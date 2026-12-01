"""
โครงสร้างฐานข้อมูล (Database) ของ DormFix
ตารางหลักทั้งหมด 6 ตาราง (ยังไม่นับตาราง User ที่ Django มีให้อยู่แล้ว):

    User (Django)            -> บัญชีผู้ใช้ทุกคน (username / email / password)
    UserProfile              -> ข้อมูลเสริมของผู้ใช้ : role (admin/owner/tenant), หอที่สังกัด, เลขห้อง, รูปโปรไฟล์
    Dormitory                -> หอพัก 1 แห่ง (เหมือน "ห้องเรียน") มีเจ้าของ 1 คน และมีรหัสเข้าหอ join_code
    MaintenanceTicket        -> ใบแจ้งซ่อม 1 ใบ (ผูกกับหอพัก + ลูกหอที่แจ้ง)
    TicketComment            -> ประวัติคอมเมนต์ / การอัปเดตสถานะของใบแจ้งซ่อม
    TicketImage              -> รูปภาพประกอบ (ใบแจ้งซ่อม หรือ คอมเมนต์)
    Announcement             -> ประกาศข่าวสารของหอพัก (เจ้าของหอโพสต์ให้ลูกหอของตัวเองดู)

ความสัมพันธ์ (ลูกศร = "เป็นของ"):
    Dormitory  -> owner (User)            : 1 หอ มีเจ้าของ 1 คน
    UserProfile -> dormitory (Dormitory)  : ลูกหอหลายคน สังกัดหอเดียวกันได้
    MaintenanceTicket -> dormitory, reporter(User)
    TicketComment -> ticket, user
    TicketImage -> ticket (และ comment ถ้าเป็นรูปจากการคอมเมนต์)
"""
import secrets

from django.conf import settings
from django.db import models

# ---- ค่าคงที่ที่ใช้เป็นตัวเลือก (choices) ----
ROLE_CHOICES = [
    ('admin', 'แอดมินระบบกลาง'),
    ('owner', 'เจ้าของหอพัก'),
    ('tenant', 'ลูกหอ / ผู้เช่า'),
]

DORM_STATUS_CHOICES = [
    ('pending', 'รออนุมัติ'),
    ('approved', 'อนุมัติแล้ว'),
    ('suspended', 'ระงับการใช้งาน'),
]

CATEGORY_CHOICES = [
    ('electric', 'ไฟฟ้า'),
    ('plumbing', 'ประปา / ท่อน้ำ'),
    ('aircon', 'แอร์ / พัดลม'),
    ('furniture', 'เฟอร์นิเจอร์'),
    ('internet', 'อินเทอร์เน็ต / Wi-Fi'),
    ('door', 'ประตู / กุญแจ'),
    ('other', 'อื่นๆ'),
]

TICKET_STATUS_CHOICES = [
    ('pending', 'รอตรวจสอบ'),
    ('in_progress', 'กำลังดำเนินการซ่อม'),
    ('done', 'ซ่อมเสร็จเรียบร้อย'),
]

PRIORITY_CHOICES = [
    ('normal', 'ปกติ'),
    ('urgent', 'เร่งด่วน'),
]


def generate_join_code():
    """สร้างรหัสเข้าหอแบบสุ่ม เช่น DF-7K2QX9 (ไม่ใช้ตัวอักษรที่สับสนง่าย เช่น O/0, I/1)"""
    alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
    return 'DF-' + ''.join(secrets.choice(alphabet) for _ in range(6))


class Dormitory(models.Model):
    """ตารางหอพัก = 'ห้องเรียน' ในคำเปรียบเทียบของอาจารย์"""
    name = models.CharField('ชื่อหอพัก', max_length=120)
    address = models.CharField('ที่อยู่', max_length=255, blank=True)
    phone = models.CharField('เบอร์ติดต่อ', max_length=30, blank=True)
    description = models.TextField('รายละเอียด', blank=True)
    # รหัสเข้าหอ : เจ้าของหอส่งให้ลูกหอ เพื่อให้ลูกหอกรอกแล้วเข้ามาอยู่ในหอนี้
    join_code = models.CharField(max_length=20, unique=True, blank=True)
    owner = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='dormitory'
    )
    # แอดมินกลางเป็นคนเปลี่ยนสถานะนี้ (รออนุมัติ -> อนุมัติแล้ว / ระงับ)
    status = models.CharField(max_length=20, choices=DORM_STATUS_CHOICES, default='pending')
    created_at = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        if not self.join_code:
            code = generate_join_code()
            while Dormitory.objects.filter(join_code=code).exists():
                code = generate_join_code()
            self.join_code = code
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name


class UserProfile(models.Model):
    """ข้อมูลเสริมของผู้ใช้ (ต่อจากตาราง User ของ Django แบบ 1 ต่อ 1)"""
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='profile'
    )
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='tenant')
    # ลูกหอสังกัดหอไหน (เจ้าของหอไม่ต้องใช้ช่องนี้ เพราะดูจาก Dormitory.owner แทน)
    dormitory = models.ForeignKey(
        Dormitory, on_delete=models.SET_NULL, null=True, blank=True, related_name='members'
    )
    room_number = models.CharField('เลขห้อง', max_length=20, blank=True)
    phone = models.CharField('เบอร์โทร', max_length=30, blank=True)
    # เก็บรูปโปรไฟล์เป็น Base64 ในฐานข้อมูลเลย (กันรูปหายเวลา Render รีสตาร์ทเซิร์ฟเวอร์)
    avatar_base64 = models.TextField(null=True, blank=True)

    def __str__(self):
        return f'{self.user.username} ({self.role})'


class MaintenanceTicket(models.Model):
    """ใบแจ้งซ่อม 1 ใบ"""
    dormitory = models.ForeignKey(Dormitory, on_delete=models.CASCADE, related_name='tickets')
    reporter = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='tickets'
    )
    room_number = models.CharField('เลขห้อง / ตำแหน่ง', max_length=50)
    category = models.CharField(max_length=20, choices=CATEGORY_CHOICES, default='other')
    title = models.CharField('หัวข้อปัญหา', max_length=150)
    description = models.TextField('รายละเอียดอาการ', blank=True)
    priority = models.CharField(max_length=10, choices=PRIORITY_CHOICES, default='normal')
    status = models.CharField(max_length=20, choices=TICKET_STATUS_CHOICES, default='pending')
    # เจ้าของหอกรอกข้อมูลช่างที่นัดมาซ่อม (ไม่ต้องให้ช่างสมัครสมาชิก)
    technician_info = models.CharField('ข้อมูลช่าง / เวลานัดซ่อม', max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    @property
    def code(self):
        # รหัสใบงาน เช่น FIX-0005
        return f'FIX-{self.pk:04d}'

    def __str__(self):
        return f'{self.code} {self.title}'


class TicketComment(models.Model):
    """ประวัติคอมเมนต์ของใบแจ้งซ่อม (kind='status' คือข้อความอัตโนมัติตอนเปลี่ยนสถานะ)"""
    ticket = models.ForeignKey(MaintenanceTicket, on_delete=models.CASCADE, related_name='comments')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    message = models.TextField()
    kind = models.CharField(max_length=10, default='comment')  # comment / status
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at']


class TicketImage(models.Model):
    """รูปภาพ (เก็บเป็น Base64 ในฐานข้อมูล) ผูกกับใบแจ้งซ่อม หรือผูกกับคอมเมนต์"""
    ticket = models.ForeignKey(MaintenanceTicket, on_delete=models.CASCADE, related_name='images')
    comment = models.ForeignKey(
        TicketComment, on_delete=models.CASCADE, null=True, blank=True, related_name='images'
    )
    image_data = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)


class Announcement(models.Model):
    """ประกาศของหอพัก (เช่น แจ้งปิดน้ำ) เห็นเฉพาะคนในหอเดียวกัน"""
    dormitory = models.ForeignKey(Dormitory, on_delete=models.CASCADE, related_name='announcements')
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    title = models.CharField(max_length=150)
    content = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
