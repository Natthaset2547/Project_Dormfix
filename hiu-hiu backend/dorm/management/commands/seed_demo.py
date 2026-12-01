"""
สร้างข้อมูลตัวอย่าง (Demo) ให้เว็บมีของโชว์ทันทีหลังติดตั้ง

วิธีรัน:   python manage.py seed_demo            (สร้างเฉพาะตอนฐานข้อมูลยังไม่มีหอพัก)
           python manage.py seed_demo --reset    (ลบข้อมูลหอพักเดิมของระบบนี้ แล้วสร้างใหม่)

บัญชีทดสอบทั้งหมด (รหัสผ่านเดียวกันหมด = Dorm12345, ยกเว้นแอดมิน = Admin12345):
    แอดมินกลาง : dormadmin
    เจ้าของหอ  : owner_sukjai (หอพักสุขใจ) / owner_greenview (กรีนวิวเพลส) / owner_bansuan (บ้านสวน - รออนุมัติ)
    ลูกหอ      : tenant_somchai, tenant_malee, tenant_ploy (หอสุขใจ) / tenant_nat, tenant_kan (กรีนวิว)
"""
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.utils import timezone

from dorm.models import (
    Announcement,
    Dormitory,
    MaintenanceTicket,
    TicketComment,
    UserProfile,
)

OWNER_PASSWORD = 'Dorm12345'
ADMIN_PASSWORD = 'Admin12345'


class Command(BaseCommand):
    help = 'สร้างข้อมูลตัวอย่างของ DormFix (หอพักจำลอง 3 หอ + ใบแจ้งซ่อม + บัญชีทดสอบ)'

    def add_arguments(self, parser):
        parser.add_argument('--reset', action='store_true', help='ลบข้อมูลตัวอย่างเดิมแล้วสร้างใหม่')

    def handle(self, *args, **options):
        User = get_user_model()

        # ---- แอดมินกลาง (สร้างเสมอ ถ้ายังไม่มี) ----
        admin_user, created = User.objects.get_or_create(
            username='dormadmin',
            defaults={'email': 'admin@dormfix.test', 'is_staff': True, 'is_superuser': True},
        )
        if created:
            admin_user.set_password(ADMIN_PASSWORD)
            admin_user.save()
        profile = UserProfile.objects.get_or_create(user=admin_user)[0]
        profile.role = 'admin'
        profile.save()

        if options['reset']:
            demo_users = User.objects.filter(
                username__in=[
                    'owner_sukjai', 'owner_greenview', 'owner_bansuan',
                    'tenant_somchai', 'tenant_malee', 'tenant_ploy', 'tenant_nat', 'tenant_kan',
                ]
            )
            demo_users.delete()   # ลบแล้วหอพัก/ใบแจ้งซ่อมที่ผูกอยู่หายตามอัตโนมัติ (CASCADE)
        elif Dormitory.objects.exists():
            self.stdout.write('มีข้อมูลหอพักอยู่แล้ว ข้ามการสร้างข้อมูลตัวอย่าง (ใช้ --reset ถ้าต้องการสร้างใหม่)')
            return

        def make_user(username, role, phone=''):
            user = User.objects.create_user(
                username=username, email=f'{username}@dormfix.test', password=OWNER_PASSWORD
            )
            p = UserProfile.objects.get_or_create(user=user)[0]
            p.role = role
            p.phone = phone
            p.save()
            return user

        # ---- เจ้าของหอ + หอพัก ----
        owner1 = make_user('owner_sukjai', 'owner', '081-111-1111')
        owner2 = make_user('owner_greenview', 'owner', '082-222-2222')
        owner3 = make_user('owner_bansuan', 'owner', '083-333-3333')

        dorm1 = Dormitory.objects.create(
            name='หอพักสุขใจ', address='ซอยมหาวิทยาลัย 3 ต.ในเมือง', phone='081-111-1111',
            description='หอพักนักศึกษา 3 ชั้น 24 ห้อง มีลิฟต์และที่จอดรถ', owner=owner1, status='approved',
        )
        dorm2 = Dormitory.objects.create(
            name='กรีนวิวเพลส', address='ถนนรอบมหาวิทยาลัย ต.ในเมือง', phone='082-222-2222',
            description='หอพักบรรยากาศร่มรื่น ใกล้โรงอาหารกลาง', owner=owner2, status='approved',
        )
        Dormitory.objects.create(
            name='บ้านสวนเรสซิเดนซ์', address='ซอยหลังตลาดสด', phone='083-333-3333',
            description='หอพักเปิดใหม่ รอแอดมินอนุมัติเข้าระบบ', owner=owner3, status='pending',
        )

        # ---- ลูกหอ ----
        def make_tenant(username, dorm, room, phone):
            user = make_user(username, 'tenant', phone)
            p = user.profile
            p.dormitory = dorm
            p.room_number = room
            p.save()
            return user

        somchai = make_tenant('tenant_somchai', dorm1, 'A101', '084-000-0101')
        malee = make_tenant('tenant_malee', dorm1, 'A102', '084-000-0102')
        ploy = make_tenant('tenant_ploy', dorm1, 'A203', '084-000-0203')
        nat = make_tenant('tenant_nat', dorm2, 'B201', '085-000-0201')
        kan = make_tenant('tenant_kan', dorm2, 'B305', '085-000-0305')

        now = timezone.now()

        def ticket(dorm, reporter, room, category, title, desc, status, days_ago,
                   priority='normal', tech='', comments=()):
            t = MaintenanceTicket.objects.create(
                dormitory=dorm, reporter=reporter, room_number=room, category=category,
                title=title, description=desc, priority=priority, status=status,
                technician_info=tech,
            )
            when = now - timedelta(days=days_ago, hours=2)
            MaintenanceTicket.objects.filter(pk=t.pk).update(created_at=when, updated_at=when + timedelta(hours=5))
            for user, message, kind, hours_after in comments:
                c = TicketComment.objects.create(ticket=t, user=user, message=message, kind=kind)
                TicketComment.objects.filter(pk=c.pk).update(created_at=when + timedelta(hours=hours_after))
            return t

        # ---- ใบแจ้งซ่อมของหอสุขใจ ----
        ticket(dorm1, somchai, 'A101', 'aircon', 'แอร์ไม่เย็น มีน้ำหยด',
               'เปิดแอร์มา 2 วันแล้วลมไม่เย็น และมีน้ำหยดลงพื้นใต้เครื่อง', 'pending', 0, 'urgent')
        ticket(dorm1, malee, 'A102', 'plumbing', 'ก๊อกน้ำในห้องน้ำรั่ว',
               'ก๊อกอ่างล้างหน้ารั่วตลอดเวลา ปิดไม่สนิท', 'in_progress', 2,
               tech='ช่างสมศักดิ์ 081-555-0001 เข้าซ่อมพรุ่งนี้ 14:00',
               comments=[
                   (malee, 'น้ำรั่วหนักขึ้นเรื่อยๆ ค่ะ', 'comment', 1),
                   (owner1, 'รับเรื่องแล้วครับ ติดต่อช่างให้แล้ว', 'comment', 3),
                   (owner1, 'เปลี่ยนสถานะเป็น "กำลังดำเนินการซ่อม"', 'status', 3),
               ])
        ticket(dorm1, ploy, 'A203', 'electric', 'หลอดไฟทางเดินชั้น 2 ดับ',
               'หลอดไฟหน้าห้อง A203 ดับ ตอนกลางคืนมืดมาก', 'done', 6,
               tech='เปลี่ยนหลอด LED โดยช่างประจำหอ',
               comments=[
                   (owner1, 'เปลี่ยนหลอดไฟเรียบร้อยแล้วครับ', 'comment', 20),
                   (owner1, 'เปลี่ยนสถานะเป็น "ซ่อมเสร็จเรียบร้อย"', 'status', 20),
                   (ploy, 'สว่างแล้วค่ะ ขอบคุณมากค่ะ', 'comment', 24),
               ])
        ticket(dorm1, somchai, 'A101', 'internet', 'Wi-Fi หลุดบ่อย',
               'สัญญาณ Wi-Fi ในห้องหลุดทุกๆ 10 นาที ทำงานออนไลน์ไม่ได้', 'in_progress', 1,
               tech='ติดต่อผู้ให้บริการอินเทอร์เน็ต นัดตรวจสาย วันพฤหัส',
               comments=[(owner1, 'เปลี่ยนสถานะเป็น "กำลังดำเนินการซ่อม"', 'status', 4)])
        ticket(dorm1, malee, 'A102', 'door', 'กุญแจประตูฝืด ไขไม่ออก',
               'ลูกบิดประตูฝืด ต้องออกแรงมากถึงจะไขได้', 'done', 9,
               tech='ช่างกุญแจ โทร 089-555-0002',
               comments=[(owner1, 'เปลี่ยนสถานะเป็น "ซ่อมเสร็จเรียบร้อย"', 'status', 30)])
        ticket(dorm1, ploy, 'A203', 'furniture', 'เตียงนอนมีเสียงดัง โครงหลวม',
               'โครงเตียงหลวม มีเสียงดังเวลาพลิกตัว', 'pending', 0)

        # ---- ใบแจ้งซ่อมของกรีนวิวเพลส ----
        ticket(dorm2, nat, 'B201', 'electric', 'ปลั๊กไฟข้างเตียงไม่มีไฟ',
               'ปลั๊กข้างเตียงชาร์จมือถือไม่ได้ เบรกเกอร์ไม่ตัด', 'pending', 1, 'urgent')
        ticket(dorm2, kan, 'B305', 'aircon', 'พัดลมเพดานส่งเสียงดัง',
               'พัดลมเพดานสั่นและมีเสียงดังเวลาเปิดแรงๆ', 'in_progress', 3,
               tech='ช่างบุญช่วย 086-555-0003 นัดเข้าซ่อม เสาร์ 10:00',
               comments=[(owner2, 'เปลี่ยนสถานะเป็น "กำลังดำเนินการซ่อม"', 'status', 5)])
        ticket(dorm2, nat, 'B201', 'plumbing', 'ท่อน้ำทิ้งอ่างล้างจานอุดตัน',
               'น้ำไหลช้ามาก มีกลิ่นเหม็น', 'done', 8,
               tech='ช่างสมหมาย ล้างท่อด้วยเครื่องอัดแรงดัน',
               comments=[(owner2, 'เปลี่ยนสถานะเป็น "ซ่อมเสร็จเรียบร้อย"', 'status', 26)])
        ticket(dorm2, kan, 'B305', 'internet', 'รหัส Wi-Fi ชั้น 3 ใช้ไม่ได้',
               'ใส่รหัสที่หอให้มาแล้วเชื่อมต่อไม่ได้', 'done', 5,
               comments=[(owner2, 'เปลี่ยนสถานะเป็น "ซ่อมเสร็จเรียบร้อย"', 'status', 10)])

        # ---- ประกาศ ----
        Announcement.objects.create(
            dormitory=dorm1, author=owner1, title='แจ้งปิดน้ำล้างแทงก์ วันเสาร์นี้',
            content='วันเสาร์ที่ 6 ธ.ค. เวลา 09:00-12:00 น. จะปิดน้ำเพื่อล้างแทงก์น้ำของหอ ขอให้ลูกหอสำรองน้ำไว้ใช้ล่วงหน้านะครับ')
        Announcement.objects.create(
            dormitory=dorm1, author=owner1, title='เตือนค่าเช่าประจำเดือน',
            content='ขอให้ลูกหอชำระค่าเช่าภายในวันที่ 5 ของทุกเดือน หากมีปัญหาแจ้งเจ้าของหอได้เลยครับ')
        Announcement.objects.create(
            dormitory=dorm2, author=owner2, title='ปรับปรุงสัญญาณ Wi-Fi ชั้น 3',
            content='วันจันทร์นี้ช่างจะเข้าเปลี่ยนเราเตอร์ชั้น 3 อินเทอร์เน็ตอาจหลุดช่วง 13:00-15:00 น. ขออภัยในความไม่สะดวก')

        self.stdout.write(self.style.SUCCESS('สร้างข้อมูลตัวอย่าง DormFix เรียบร้อย'))
