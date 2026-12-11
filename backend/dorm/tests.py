from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient

from .models import Dormitory, MaintenanceTicket


class DormFixFlowTests(TestCase):
    """ทดสอบเส้นทางหลักของระบบ + การแยกข้อมูลแต่ละหอ (Multi-tenant)"""

    def setUp(self):
        call_command('seed_demo', verbosity=0)

    def login(self, username, password='Dorm12345'):
        client = APIClient()
        res = client.post('/api/auth/login/', {'identifier': username, 'password': password}, format='json')
        self.assertEqual(res.status_code, 200, res.content)
        return client

    def test_tenant_sees_only_own_tickets(self):
        client = self.login('tenant_somchai')
        data = client.get('/api/tickets/').json()
        self.assertTrue(data)
        self.assertTrue(all(t['reporter'] == 'tenant_somchai' for t in data))

    def test_owner_sees_only_own_dorm(self):
        client = self.login('owner_sukjai')
        data = client.get('/api/tickets/').json()
        self.assertTrue(data)
        self.assertTrue(all(t['dormitory']['name'] == 'หอพักสุขใจ' for t in data))

    def test_owner_cannot_open_other_dorm_ticket(self):
        other = MaintenanceTicket.objects.filter(dormitory__name='กรีนวิวเพลส').first()
        client = self.login('owner_sukjai')
        self.assertEqual(client.get(f'/api/tickets/{other.id}/').status_code, 404)
        res = client.patch(f'/api/tickets/{other.id}/', {'status': 'done'}, format='json')
        self.assertEqual(res.status_code, 404)

    def test_tenant_cannot_change_status(self):
        ticket = MaintenanceTicket.objects.filter(reporter__username='tenant_somchai').first()
        client = self.login('tenant_somchai')
        res = client.patch(f'/api/tickets/{ticket.id}/', {'status': 'done'}, format='json')
        self.assertEqual(res.status_code, 403)

    def test_owner_updates_status_and_logs_history(self):
        ticket = MaintenanceTicket.objects.filter(dormitory__name='หอพักสุขใจ', status='pending').first()
        client = self.login('owner_sukjai')
        res = client.patch(
            f'/api/tickets/{ticket.id}/',
            {'status': 'in_progress', 'technician_info': 'ช่างเอ 081-000-0000'},
            format='json',
        )
        self.assertEqual(res.status_code, 200)
        body = res.json()
        self.assertEqual(body['status'], 'in_progress')
        self.assertTrue(any(c['kind'] == 'status' for c in body['comments']))

    def test_register_tenant_with_join_code_and_report(self):
        dorm = Dormitory.objects.get(name='หอพักสุขใจ')
        client = APIClient()
        res = client.post('/api/auth/register/', {
            'username': 'new_tenant', 'email': 'new@test.com', 'password': 'Passw0rd123',
            'role': 'tenant', 'join_code': dorm.join_code, 'room_number': 'A301',
        }, format='json')
        self.assertEqual(res.status_code, 201, res.content)
        res = client.post('/api/tickets/', {'title': 'ไฟดับ', 'category': 'electric'}, format='json')
        self.assertEqual(res.status_code, 201, res.content)
        self.assertEqual(res.json()['room_number'], 'A301')

    def test_owner_register_is_pending_until_admin_approves(self):
        client = APIClient()
        res = client.post('/api/auth/register/', {
            'username': 'new_owner', 'email': 'o@test.com', 'password': 'Passw0rd123',
            'role': 'owner', 'dorm_name': 'หอใหม่',
        }, format='json')
        self.assertEqual(res.status_code, 201)
        dorm = Dormitory.objects.get(name='หอใหม่')
        self.assertEqual(dorm.status, 'pending')
        # ยังไม่อนุมัติ -> ลูกหอใช้รหัสเข้าหอไม่ได้
        tenant = self.login('tenant_nat')
        res = tenant.post('/api/dorm/join/', {'join_code': dorm.join_code}, format='json')
        self.assertEqual(res.status_code, 400)
        # แอดมินอนุมัติ -> เข้าได้
        admin = self.login('dormadmin', 'Admin12345')
        res = admin.patch(f'/api/dorms/{dorm.id}/status/', {'status': 'approved'}, format='json')
        self.assertEqual(res.status_code, 200)
        res = tenant.post('/api/dorm/join/', {'join_code': dorm.join_code, 'room_number': 'C1'}, format='json')
        self.assertEqual(res.status_code, 200)

    def test_only_admin_lists_all_dorms(self):
        self.assertEqual(self.login('owner_sukjai').get('/api/dorms/').status_code, 403)
        res = self.login('dormadmin', 'Admin12345').get('/api/dorms/')
        self.assertEqual(res.status_code, 200)
        self.assertGreaterEqual(len(res.json()), 3)

    def test_announcements_scoped_to_dorm(self):
        titles = [a['title'] for a in self.login('tenant_nat').get('/api/announcements/').json()]
        self.assertEqual(titles, ['ปรับปรุงสัญญาณ Wi-Fi ชั้น 3'])

    def test_public_overview_and_check_code(self):
        client = APIClient()
        res = client.get('/api/public/overview/')
        self.assertEqual(res.status_code, 200)
        body = res.json()
        names = [d['name'] for d in body['dorms']]
        self.assertIn('หอพักสุขใจ', names)
        self.assertNotIn('บ้านสวนเรสซิเดนซ์', names)  # หอที่รออนุมัติต้องไม่โชว์หน้าแรก
        self.assertTrue(all('join_code' not in d for d in body['dorms']))  # ห้ามหลุดรหัสเข้าหอ

        approved_dorm = Dormitory.objects.get(name='หอพักสุขใจ')
        pending_dorm = Dormitory.objects.get(name='บ้านสวนเรสซิเดนซ์')
        ok = client.get(f'/api/public/check-code/?code={approved_dorm.join_code}')
        self.assertEqual(ok.status_code, 200)
        self.assertEqual(ok.json()['name'], 'หอพักสุขใจ')
        blocked = client.get(f'/api/public/check-code/?code={pending_dorm.join_code}')
        self.assertEqual(blocked.status_code, 404)

    def test_tenant_can_cancel_only_pending_own_ticket(self):
        pending_t = MaintenanceTicket.objects.filter(reporter__username='tenant_somchai', status='pending').first()
        in_prog_t = MaintenanceTicket.objects.filter(reporter__username='tenant_somchai', status='in_progress').first()

        # เจ้าของหอไม่สามารถลบใบแจ้งซ่อมของลูกหอได้ (403)
        owner = self.login('owner_sukjai')
        self.assertEqual(owner.delete(f'/api/tickets/{pending_t.id}/').status_code, 403)

        # ลูกหอไม่สามารถยกเลิกใบที่กำลังซ่อมแล้ว (400)
        tenant = self.login('tenant_somchai')
        self.assertEqual(tenant.delete(f'/api/tickets/{in_prog_t.id}/').status_code, 400)
        self.assertFalse(tenant.get(f'/api/tickets/{in_prog_t.id}/').json()['can_cancel'])

        # ลูกหอยกเลิกใบของตัวเองที่ยังรอตรวจสอบได้ (200)
        self.assertTrue(tenant.get(f'/api/tickets/{pending_t.id}/').json()['can_cancel'])
        self.assertEqual(tenant.delete(f'/api/tickets/{pending_t.id}/').status_code, 200)
        self.assertFalse(MaintenanceTicket.objects.filter(pk=pending_t.id).exists())

    def test_delete_account_rules(self):
        User = get_user_model()
        # แอดมินคนสุดท้ายไม่สามารถลบตัวเองได้ (400)
        admin = self.login('dormadmin', 'Admin12345')
        self.assertFalse(admin.get('/api/auth/me/').json()['user']['can_delete_account'])
        self.assertEqual(admin.post('/api/auth/delete-account/', {'password': 'Admin12345'}, format='json').status_code, 400)

        # รหัสผ่านผิด -> ลบไม่ได้ (400)
        tenant = self.login('tenant_ploy')
        self.assertEqual(tenant.post('/api/auth/delete-account/', {'password': 'wrongpass'}, format='json').status_code, 400)

        # ลูกหอลบบัญชีตัวเองด้วยรหัสผ่านที่ถูกต้อง -> ลบสำเร็จและใบแจ้งซ่อมของตัวเองหายไปด้วย
        self.assertEqual(tenant.post('/api/auth/delete-account/', {'password': 'Dorm12345'}, format='json').status_code, 200)
        self.assertFalse(User.objects.filter(username='tenant_ploy').exists())
        self.assertFalse(MaintenanceTicket.objects.filter(reporter__username='tenant_ploy').exists())

        # เจ้าของหอลบบัญชีตัวเอง -> หอพักถูกลบ แต่ลูกหอในหอยังอยู่และหลุดจากหอเดิม (dormitory=None)
        owner = self.login('owner_greenview')
        self.assertEqual(owner.post('/api/auth/delete-account/', {'password': 'Dorm12345'}, format='json').status_code, 200)
        self.assertFalse(Dormitory.objects.filter(name='กรีนวิวเพลส').exists())
        nat = User.objects.get(username='tenant_nat')
        self.assertIsNone(nat.profile.dormitory)
        self.assertEqual(nat.profile.room_number, '')

    def test_admin_quota_and_last_admin_protection(self):
        User = get_user_model()
        # คนไม่ใช่แอดมินเข้าไม่ได้ (403)
        self.assertEqual(self.login('owner_sukjai').get('/api/admins/').status_code, 403)

        admin = self.login('dormadmin', 'Admin12345')
        # เพิ่มแอดมินคนที่ 2 และคนที่ 3 ได้ (โควตาสูงสุด = 3)
        r2 = admin.post('/api/admins/', {'username': 'admin2', 'email': 'a2@test.com', 'password': 'Password123'}, format='json')
        self.assertEqual(r2.status_code, 201)
        r3 = admin.post('/api/admins/', {'username': 'admin3', 'email': 'a3@test.com', 'password': 'Password123'}, format='json')
        self.assertEqual(r3.status_code, 201)
        self.assertEqual(len(r3.json()['admins']), 3)

        # คนที่ 4 ต้องเกินโควตา (400)
        r4 = admin.post('/api/admins/', {'username': 'admin4', 'email': 'a4@test.com', 'password': 'Password123'}, format='json')
        self.assertEqual(r4.status_code, 400)

        # พอมีแอดมินมากกว่า 1 คนแล้ว admin2 สามารถลบบัญชีตัวเองได้ (200)
        admin2 = self.login('admin2', 'Password123')
        self.assertTrue(admin2.get('/api/auth/me/').json()['user']['can_delete_account'])
        self.assertEqual(admin2.post('/api/auth/delete-account/', {'password': 'Password123'}, format='json').status_code, 200)
        self.assertFalse(User.objects.filter(username='admin2').exists())

    def test_admin_user_list_and_suspend(self):
        # คนไม่ใช่แอดมินเข้าไม่ได้ (403)
        self.assertEqual(self.login('owner_sukjai').get('/api/users/').status_code, 403)

        admin = self.login('dormadmin', 'Admin12345')
        res = admin.get('/api/users/')
        self.assertEqual(res.status_code, 200)
        users = res.json()
        somchai = next(u for u in users if u['username'] == 'tenant_somchai')
        self.assertTrue(somchai['is_active'])
        self.assertFalse(any(u['role'] == 'admin' for u in users))

        # แอดมินระงับบัญชี tenant_somchai -> ล็อกอินไม่ได้ (403) และ session เดิมหลุดทันที (401)
        tenant_client = self.login('tenant_somchai')
        patch = admin.patch(f"/api/users/{somchai['id']}/active/", {'is_active': False}, format='json')
        self.assertEqual(patch.status_code, 200)
        self.assertFalse(patch.json()['is_active'])
        self.assertEqual(tenant_client.get('/api/auth/me/').status_code, 401)
        login_res = APIClient().post('/api/auth/login/', {'identifier': 'tenant_somchai', 'password': 'Dorm12345'}, format='json')
        self.assertEqual(login_res.status_code, 403)

        # แอดมินปลดระงับ -> กลับมาล็อกอินได้ตามปกติ (200)
        patch2 = admin.patch(f"/api/users/{somchai['id']}/active/", {'is_active': True}, format='json')
        self.assertEqual(patch2.status_code, 200)
        self.assertTrue(patch2.json()['is_active'])
        self.login('tenant_somchai')

        # แอดมินลบบัญชีลูกหอและเจ้าของหอถาวรได้ (คนไม่ใช่แอดมินลบไม่ได้ 403)
        User = get_user_model()
        self.assertEqual(self.login('owner_sukjai').delete(f"/api/users/{somchai['id']}/").status_code, 403)
        self.assertEqual(admin.delete(f"/api/users/{somchai['id']}/").status_code, 200)
        self.assertFalse(User.objects.filter(username='tenant_somchai').exists())

        gv_owner = User.objects.get(username='owner_greenview')
        self.assertEqual(admin.delete(f'/api/users/{gv_owner.id}/').status_code, 200)
        self.assertFalse(Dormitory.objects.filter(name='กรีนวิวเพลส').exists())
        nat = User.objects.get(username='tenant_nat')
        self.assertIsNone(nat.profile.dormitory)
        self.assertEqual(nat.profile.room_number, '')






