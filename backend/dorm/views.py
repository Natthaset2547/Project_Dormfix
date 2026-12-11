"""
ไฟล์ views.py = "สมองของหลังบ้าน (Backend API)"
หน้าบ้าน (Next.js) จะยิง Request มาที่ URL ใน urls.py -> ฟังก์ชันในไฟล์นี้ทำงาน -> ส่งข้อมูล JSON กลับไป

รูปแบบการทำงานของแต่ละฟังก์ชันจะคล้ายกันหมด:
    1) เช็กว่าล็อกอินหรือยัง            (@auth_required)
    2) เช็กสิทธิ์ตาม role               (admin / owner / tenant)
    3) อ่าน/เขียนข้อมูลในฐานข้อมูล      (Model ใน models.py)
    4) ส่งผลลัพธ์กลับเป็น JSON          (Response)
"""
import base64
import io
from functools import wraps

from django.contrib.auth import authenticate, get_user_model, login, logout
from django.middleware.csrf import get_token
from django.utils import timezone
from django.views.decorators.csrf import ensure_csrf_cookie
from PIL import Image, ImageOps
from rest_framework.decorators import api_view
from rest_framework.response import Response

from .models import (
    CATEGORY_CHOICES,
    DORM_STATUS_CHOICES,
    PRIORITY_CHOICES,
    TICKET_STATUS_CHOICES,
    Announcement,
    Dormitory,
    MaintenanceTicket,
    TicketComment,
    TicketImage,
    UserProfile,
)

CATEGORY_LABELS = dict(CATEGORY_CHOICES)
STATUS_LABELS = dict(TICKET_STATUS_CHOICES)
PRIORITY_LABELS = dict(PRIORITY_CHOICES)
DORM_STATUS_LABELS = dict(DORM_STATUS_CHOICES)
MAX_IMAGES = 10
MAX_ADMINS = 3   # กำหนดโควตาจำนวนแอดมินระบบกลางสูงสุด (แก้เลขนี้ได้ตามต้องการ)


# =====================================================================
# 1) ฟังก์ชันช่วย (Helper) ใช้ซ้ำหลายที่
# =====================================================================
def auth_required(view):
    """ตัวครอบ: ถ้ายังไม่ล็อกอินให้ตอบ 401 ทันที"""
    @wraps(view)
    def wrapper(request, *args, **kwargs):
        if not request.user.is_authenticated:
            return Response({'error': 'กรุณาเข้าสู่ระบบก่อน'}, status=401)
        return view(request, *args, **kwargs)
    return wrapper


def get_profile(user):
    profile, _ = UserProfile.objects.get_or_create(user=user)
    return profile


def role_of(user):
    """บอกว่าผู้ใช้คนนี้คือใคร: admin / owner / tenant"""
    if user.is_staff or user.is_superuser:
        return 'admin'
    return get_profile(user).role


def admin_users_qs():
    """รายชื่อบัญชีแอดมินระบบกลางทั้งหมด (ใช้เช็กโควตาและกันลบแอดมินคนสุดท้าย)"""
    from django.db.models import Q
    User = get_user_model()
    return User.objects.filter(
        Q(is_staff=True) | Q(is_superuser=True) | Q(profile__role='admin')
    ).distinct().order_by('id')


def dorm_of(user):
    """หอพักที่ผู้ใช้สังกัดอยู่ (เจ้าของ = หอที่ตัวเองเป็นเจ้าของ, ลูกหอ = หอที่เข้าร่วม)"""
    role = role_of(user)
    if role == 'owner':
        return Dormitory.objects.filter(owner=user).first()
    if role == 'tenant':
        return get_profile(user).dormitory
    return None


def visible_tickets(user):
    """ใบแจ้งซ่อมที่ผู้ใช้คนนี้ "มีสิทธิ์เห็น" (หัวใจของการแยกข้อมูลแต่ละหอ)"""
    role = role_of(user)
    qs = MaintenanceTicket.objects.select_related('dormitory', 'reporter')
    if role == 'admin':
        return qs                                   # แอดมินเห็นทุกหอ
    if role == 'owner':
        dorm = dorm_of(user)
        return qs.filter(dormitory=dorm) if dorm else qs.none()   # เจ้าของเห็นเฉพาะหอตัวเอง
    return qs.filter(reporter=user)                 # ลูกหอเห็นเฉพาะใบที่ตัวเองแจ้ง


def can_manage_ticket(user, ticket):
    """เปลี่ยนสถานะ/ใส่ข้อมูลช่างได้ไหม -> แอดมิน หรือเจ้าของหอที่ใบนี้สังกัด"""
    role = role_of(user)
    if role == 'admin':
        return True
    return role == 'owner' and ticket.dormitory.owner_id == user.id


def can_cancel_ticket(user, ticket):
    """ลูกหอผู้แจ้งยกเลิกใบแจ้งซ่อมได้เฉพาะตอนสถานะยังเป็น 'รอตรวจสอบ' เท่านั้น"""
    return ticket.status == 'pending' and ticket.reporter_id == user.id


def encode_image(uploaded, max_size=1024, quality=75):
    """ย่อรูป -> แปลงเป็น JPEG -> เข้ารหัส Base64 เพื่อเก็บในฐานข้อมูล"""
    img = Image.open(uploaded)
    img = ImageOps.exif_transpose(img).convert('RGB')
    img.thumbnail((max_size, max_size), Image.Resampling.LANCZOS)
    buffer = io.BytesIO()
    img.save(buffer, format='JPEG', quality=quality, optimize=True)
    return 'data:image/jpeg;base64,' + base64.b64encode(buffer.getvalue()).decode('ascii')


def save_images(request, ticket, comment=None):
    """บันทึกรูปที่แนบมากับฟอร์ม (ช่องชื่อ 'images') ลงตาราง TicketImage"""
    for file in request.FILES.getlist('images')[:MAX_IMAGES]:
        try:
            TicketImage.objects.create(ticket=ticket, comment=comment, image_data=encode_image(file))
        except Exception:
            continue  # ไฟล์ที่ไม่ใช่รูปภาพ ข้ามไป


# =====================================================================
# 2) ตัวแปลงข้อมูลจาก Model -> dict (เพื่อส่งเป็น JSON)
# =====================================================================
def user_payload(user):
    profile = get_profile(user)
    role = role_of(user)
    dorm = dorm_of(user)
    return {
        'id': user.id,
        'username': user.username,
        'email': user.email,
        'is_staff': user.is_staff,
        'role': role,
        'can_delete_account': (role != 'admin') or (admin_users_qs().count() > 1),
        'avatar': profile.avatar_base64 or None,
        'phone': profile.phone,
        'room_number': profile.room_number,
        'dormitory': {
            'id': dorm.id,
            'name': dorm.name,
            'status': dorm.status,
            'status_label': DORM_STATUS_LABELS[dorm.status],
        } if dorm else None,
    }


def ticket_payload(ticket, detail=False, user=None):
    first_image = ticket.images.filter(comment__isnull=True).first()   # รูปแรกใช้เป็นภาพปกการ์ด
    data = {
        'id': ticket.id,
        'code': ticket.code,
        'title': ticket.title,
        'category': ticket.category,
        'category_label': CATEGORY_LABELS.get(ticket.category, ticket.category),
        'status': ticket.status,
        'status_label': STATUS_LABELS[ticket.status],
        'priority': ticket.priority,
        'priority_label': PRIORITY_LABELS[ticket.priority],
        'room_number': ticket.room_number,
        'technician_info': ticket.technician_info,
        'dormitory': {'id': ticket.dormitory_id, 'name': ticket.dormitory.name},
        'reporter': ticket.reporter.username,
        'created_at': ticket.created_at.isoformat(),
        'updated_at': ticket.updated_at.isoformat(),
        'comment_count': ticket.comments.filter(kind='comment').count(),
        'cover': first_image.image_data if first_image else None,
    }
    if detail:
        data['description'] = ticket.description
        data['images'] = [
            {'id': img.id, 'url': img.image_data}
            for img in ticket.images.filter(comment__isnull=True)
        ]
        data['comments'] = [
            {
                'id': c.id,
                'user': c.user.username,
                'role': role_of(c.user),
                'message': c.message,
                'kind': c.kind,
                'created_at': c.created_at.isoformat(),
                'images': [{'id': i.id, 'url': i.image_data} for i in c.images.all()],
            }
            for c in ticket.comments.select_related('user').all()
        ]
        data['can_manage'] = bool(user and can_manage_ticket(user, ticket))
        data['can_cancel'] = bool(user and can_cancel_ticket(user, ticket))
    return data


def dorm_payload(dorm, include_code=False):
    data = {
        'id': dorm.id,
        'name': dorm.name,
        'address': dorm.address,
        'phone': dorm.phone,
        'description': dorm.description,
        'status': dorm.status,
        'status_label': DORM_STATUS_LABELS[dorm.status],
        'owner': dorm.owner.username,
        'owner_email': dorm.owner.email,
        'tenant_count': dorm.members.count(),
        'ticket_count': dorm.tickets.count(),
        'created_at': dorm.created_at.isoformat(),
    }
    if include_code:
        data['join_code'] = dorm.join_code
    return data


# =====================================================================
# 3) ระบบสมาชิก (สมัคร / เข้าสู่ระบบ / ออกจากระบบ / โปรไฟล์)
# =====================================================================
@api_view(['GET'])
@ensure_csrf_cookie
def csrf_token(request):
    return Response({'csrfToken': get_token(request)})


@api_view(['POST'])
def register(request):
    data = request.data
    username = str(data.get('username', '')).strip()
    email = str(data.get('email', '')).strip()
    password = str(data.get('password', ''))
    role = str(data.get('role', 'tenant')).strip()

    if not username or not email or not password:
        return Response({'error': 'กรุณากรอกชื่อผู้ใช้ อีเมล และรหัสผ่านให้ครบ'}, status=400)
    if len(password) < 8:
        return Response({'error': 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร'}, status=400)
    if role not in ('owner', 'tenant'):
        return Response({'error': 'กรุณาเลือกประเภทผู้ใช้งาน'}, status=400)

    User = get_user_model()
    if User.objects.filter(username__iexact=username).exists():
        return Response({'error': 'ชื่อผู้ใช้นี้ถูกใช้ไปแล้ว'}, status=400)
    if User.objects.filter(email__iexact=email).exists():
        return Response({'error': 'อีเมลนี้ถูกใช้ไปแล้ว'}, status=400)

    dorm_name = str(data.get('dorm_name', '')).strip()
    join_code = str(data.get('join_code', '')).strip().upper()
    target_dorm = None
    if role == 'owner' and not dorm_name:
        return Response({'error': 'เจ้าของหอพักต้องกรอกชื่อหอพัก'}, status=400)
    if role == 'tenant' and join_code:
        target_dorm = Dormitory.objects.filter(join_code=join_code, status='approved').first()
        if not target_dorm:
            return Response({'error': 'ไม่พบรหัสเข้าหอนี้ หรือหอพักยังไม่ได้รับอนุมัติ'}, status=400)

    user = User.objects.create_user(username=username, email=email, password=password)
    profile = get_profile(user)
    profile.role = role
    profile.phone = str(data.get('phone', '')).strip()

    if role == 'owner':
        # เจ้าของหอสมัคร -> สร้างหอพักสถานะ "รออนุมัติ" รอแอดมินกลางกดอนุมัติ
        Dormitory.objects.create(
            name=dorm_name,
            address=str(data.get('dorm_address', '')).strip(),
            phone=profile.phone,
            owner=user,
            status='pending',
        )
    elif target_dorm:
        profile.dormitory = target_dorm
        profile.room_number = str(data.get('room_number', '')).strip()
    profile.save()

    login(request, user)
    return Response({'user': user_payload(user)}, status=201)


@api_view(['POST'])
def login_view(request):
    identifier = str(request.data.get('identifier', '')).strip()
    password = str(request.data.get('password', ''))
    User = get_user_model()
    found = (
        User.objects.filter(email__iexact=identifier).first()
        or User.objects.filter(username__iexact=identifier).first()
    )
    if found and not found.is_active and found.check_password(password):
        return Response({'error': 'บัญชีนี้ถูกระงับการใช้งานชั่วคราว กรุณาติดต่อแอดมิน'}, status=403)
    username = found.username if found else identifier
    user = authenticate(request, username=username, password=password)
    if user is None:
        return Response({'error': 'ชื่อผู้ใช้/อีเมล หรือรหัสผ่านไม่ถูกต้อง'}, status=400)
    login(request, user)
    return Response({'user': user_payload(user)})


@api_view(['POST'])
def logout_view(request):
    logout(request)
    return Response({'message': 'ออกจากระบบแล้ว'})


@api_view(['GET'])
def current_user(request):
    if not request.user.is_authenticated:
        return Response({'user': None}, status=401)
    return Response({'user': user_payload(request.user)})


@api_view(['PATCH'])
@auth_required
def update_profile(request):
    user = request.user
    profile = get_profile(user)
    username = str(request.data.get('username', '')).strip()
    email = str(request.data.get('email', '')).strip()
    password = str(request.data.get('password', ''))
    avatar = request.FILES.get('avatar')
    User = get_user_model()

    if avatar:
        try:
            profile.avatar_base64 = encode_image(avatar, max_size=256, quality=85)
        except Exception:
            return Response({'error': 'ไฟล์รูปภาพไม่ถูกต้อง'}, status=400)

    if 'phone' in request.data:
        profile.phone = str(request.data.get('phone', '')).strip()
    if 'room_number' in request.data and role_of(user) == 'tenant':
        profile.room_number = str(request.data.get('room_number', '')).strip()
    profile.save()

    if username and username != user.username:
        if User.objects.filter(username__iexact=username).exclude(id=user.id).exists():
            return Response({'error': 'ชื่อผู้ใช้นี้ถูกใช้ไปแล้ว'}, status=400)
        user.username = username
    if email and email != user.email:
        if User.objects.filter(email__iexact=email).exclude(id=user.id).exists():
            return Response({'error': 'อีเมลนี้ถูกใช้ไปแล้ว'}, status=400)
        user.email = email
    if password:
        if not user.check_password(str(request.data.get('old_password', ''))):
            return Response({'error': 'รหัสผ่านเดิมไม่ถูกต้อง'}, status=400)
        if len(password) < 8:
            return Response({'error': 'รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัวอักษร'}, status=400)
        user.set_password(password)
    user.save()
    if password:
        login(request, user)  # ล็อกอินใหม่ เพื่อไม่ให้ session หลุดหลังเปลี่ยนรหัสผ่าน
    return Response({'user': user_payload(user)})


@api_view(['POST'])
@auth_required
def delete_account(request):
    """ลบบัญชีของตัวเอง (ต้องยืนยันรหัสผ่าน / แอดมินลบตัวเองได้ถ้ามีแอดมินมากกว่า 1 คน)"""
    user = request.user
    role = role_of(user)
    if role == 'admin' and admin_users_qs().count() <= 1:
        return Response({'error': 'ไม่สามารถลบบัญชีได้ เนื่องจากคุณเป็นแอดมินคนสุดท้ายของระบบ'}, status=400)

    password = str(request.data.get('password', ''))
    if not password:
        return Response({'error': 'กรุณากรอกรหัสผ่านปัจจุบันเพื่อยืนยันการลบบัญชี'}, status=400)
    if not user.check_password(password):
        return Response({'error': 'รหัสผ่านไม่ถูกต้อง'}, status=400)

    # ถ้าเป็นเจ้าของหอ ล้างเลขห้องของลูกหอเดิมด้วย (บัญชีลูกหอไม่ถูกลบตาม เพราะ dormitory ใช้ SET_NULL)
    if role == 'owner':
        dorm = dorm_of(user)
        if dorm:
            dorm.members.update(room_number='')

    logout(request)
    user.delete()
    return Response({'message': 'ลบบัญชีเรียบร้อยแล้ว'})


# =====================================================================
# 3.5) จัดการบัญชีแอดมินระบบกลาง (จำกัดโควตาสูงสุด MAX_ADMINS คน)
# =====================================================================
def admins_response(current_user):
    return {
        'max_admins': MAX_ADMINS,
        'admins': [
            {
                'id': u.id,
                'username': u.username,
                'email': u.email,
                'is_me': u.id == current_user.id,
                'date_joined': u.date_joined.isoformat(),
            }
            for u in admin_users_qs()
        ],
    }


@api_view(['GET', 'POST'])
@auth_required
def admin_list(request):
    """ดูรายชื่อแอดมินทั้งหมด / เพิ่มแอดมินคนใหม่ (ไม่เกิน MAX_ADMINS คน)"""
    if role_of(request.user) != 'admin':
        return Response({'error': 'เฉพาะแอดมินเท่านั้น'}, status=403)

    if request.method == 'POST':
        if admin_users_qs().count() >= MAX_ADMINS:
            return Response({'error': f'จำนวนแอดมินครบโควตาสูงสุด ({MAX_ADMINS} คน) แล้ว'}, status=400)

        username = str(request.data.get('username', '')).strip()
        email = str(request.data.get('email', '')).strip()
        password = str(request.data.get('password', ''))
        if not username or not email or not password:
            return Response({'error': 'กรุณากรอกชื่อผู้ใช้ อีเมล และรหัสผ่านให้ครบ'}, status=400)
        if len(password) < 8:
            return Response({'error': 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร'}, status=400)

        User = get_user_model()
        if User.objects.filter(username__iexact=username).exists():
            return Response({'error': 'ชื่อผู้ใช้นี้ถูกใช้ไปแล้ว'}, status=400)
        if User.objects.filter(email__iexact=email).exists():
            return Response({'error': 'อีเมลนี้ถูกใช้ไปแล้ว'}, status=400)

        new_admin = User.objects.create_user(
            username=username, email=email, password=password, is_staff=True
        )
        profile = get_profile(new_admin)
        profile.role = 'admin'
        profile.save()
        return Response(admins_response(request.user), status=201)

    return Response(admins_response(request.user))


@api_view(['DELETE'])
@auth_required
def admin_remove(request, user_id):
    """ลบแอดมินคนอื่นออกจากระบบ (ห้ามลบตัวเองตรงนี้ และห้ามลบแอดมินคนสุดท้าย)"""
    if role_of(request.user) != 'admin':
        return Response({'error': 'เฉพาะแอดมินเท่านั้น'}, status=403)
    if user_id == request.user.id:
        return Response({'error': 'หากต้องการลบบัญชีของตัวเอง กรุณาไปที่หน้าโปรไฟล์'}, status=400)
    if admin_users_qs().count() <= 1:
        return Response({'error': 'ไม่สามารถลบแอดมินคนสุดท้ายของระบบได้'}, status=400)
    target = admin_users_qs().filter(id=user_id).first()
    if not target:
        return Response({'error': 'ไม่พบบัญชีแอดมินนี้'}, status=404)
    target.delete()
    return Response(admins_response(request.user))


def managed_user_row(u):
    profile = get_profile(u)
    role = role_of(u)
    dorm = dorm_of(u)
    return {
        'id': u.id,
        'username': u.username,
        'email': u.email,
        'role': role,
        'dorm_name': dorm.name if dorm else '',
        'room_number': profile.room_number if role == 'tenant' else '',
        'phone': profile.phone,
        'is_active': u.is_active,
        'date_joined': u.date_joined.isoformat(),
    }


@api_view(['GET'])
@auth_required
def user_list(request):
    """แอดมินกลางดูรายชื่อเจ้าของหอและลูกหอทั้งหมดในระบบ"""
    if role_of(request.user) != 'admin':
        return Response({'error': 'เฉพาะแอดมินเท่านั้น'}, status=403)
    User = get_user_model()
    admin_ids = admin_users_qs().values_list('id', flat=True)
    users = User.objects.exclude(id__in=admin_ids).select_related('profile', 'profile__dormitory').order_by('-date_joined')
    return Response([managed_user_row(u) for u in users])


@api_view(['PATCH'])
@auth_required
def user_set_active(request, user_id):
    """แอดมินกลางกดระงับบัญชี (is_active=False) หรือปลดระงับ (is_active=True)"""
    if role_of(request.user) != 'admin':
        return Response({'error': 'เฉพาะแอดมินเท่านั้น'}, status=403)
    User = get_user_model()
    target = User.objects.filter(id=user_id).first()
    if not target:
        return Response({'error': 'ไม่พบผู้ใช้งานนี้'}, status=404)
    if role_of(target) == 'admin':
        return Response({'error': 'ไม่สามารถระงับบัญชีแอดมินจากหน้านี้ได้'}, status=400)
    if 'is_active' not in request.data:
        return Response({'error': 'กรุณาระบุสถานะ is_active'}, status=400)
    target.is_active = bool(request.data.get('is_active'))
    target.save(update_fields=['is_active'])
    return Response(managed_user_row(target))


@api_view(['DELETE'])
@auth_required
def user_delete(request, user_id):
    """แอดมินกลางลบบัญชีเจ้าของหอหรือลูกหอออกจากระบบถาวร (Django จัดการ CASCADE/SET_NULL ให้อัตโนมัติ)"""
    if role_of(request.user) != 'admin':
        return Response({'error': 'เฉพาะแอดมินเท่านั้น'}, status=403)
    User = get_user_model()
    target = User.objects.filter(id=user_id).first()
    if not target:
        return Response({'error': 'ไม่พบผู้ใช้งานนี้'}, status=404)
    if role_of(target) == 'admin':
        return Response({'error': 'หากต้องการลบแอดมิน กรุณาใช้ส่วนจัดการบัญชีแอดมิน'}, status=400)
    if role_of(target) == 'owner':
        dorm = dorm_of(target)
        if dorm:
            dorm.members.update(room_number='')
    target.delete()
    return Response({'message': 'ลบบัญชีผู้ใช้งานเรียบร้อยแล้ว'})


# =====================================================================
# 4) หอพัก (Dormitory)
# =====================================================================
@api_view(['GET'])
@auth_required
def dorm_list(request):
    """แอดมินกลางดูรายชื่อหอพักทั้งหมดในระบบ"""
    if role_of(request.user) != 'admin':
        return Response({'error': 'เฉพาะแอดมินเท่านั้น'}, status=403)
    dorms = Dormitory.objects.select_related('owner').all().order_by('-created_at')
    return Response([dorm_payload(d, include_code=True) for d in dorms])


@api_view(['PATCH'])
@auth_required
def dorm_set_status(request, pk):
    """แอดมินกลางกด อนุมัติ / ระงับ หอพัก"""
    if role_of(request.user) != 'admin':
        return Response({'error': 'เฉพาะแอดมินเท่านั้น'}, status=403)
    dorm = Dormitory.objects.filter(pk=pk).first()
    if not dorm:
        return Response({'error': 'ไม่พบหอพัก'}, status=404)
    status = request.data.get('status')
    if status not in DORM_STATUS_LABELS:
        return Response({'error': 'สถานะไม่ถูกต้อง'}, status=400)
    dorm.status = status
    dorm.save()
    return Response(dorm_payload(dorm, include_code=True))


@api_view(['GET'])
@auth_required
def dorm_me(request):
    """ข้อมูลหอพักของฉัน (เจ้าของเห็นรหัสเข้าหอ + รายชื่อลูกหอ, ลูกหอเห็นข้อมูลทั่วไป)"""
    user = request.user
    role = role_of(user)
    dorm = dorm_of(user)
    if role == 'admin':
        return Response({'dormitory': None, 'members': []})
    if not dorm:
        return Response({'dormitory': None, 'members': []})

    data = dorm_payload(dorm, include_code=(role == 'owner'))
    members = []
    if role == 'owner':
        for p in dorm.members.select_related('user'):
            members.append({
                'id': p.user_id,
                'username': p.user.username,
                'email': p.user.email,
                'room_number': p.room_number,
                'phone': p.phone,
                'ticket_count': MaintenanceTicket.objects.filter(
                    dormitory=dorm, reporter=p.user
                ).count(),
            })
    return Response({'dormitory': data, 'members': members})


@api_view(['POST'])
@auth_required
def join_dorm(request):
    """ลูกหอกรอกรหัสเข้าหอ (join_code) เพื่อเข้าร่วมหอพัก"""
    user = request.user
    if role_of(user) != 'tenant':
        return Response({'error': 'เฉพาะลูกหอเท่านั้นที่เข้าร่วมหอได้'}, status=403)
    code = str(request.data.get('join_code', '')).strip().upper()
    dorm = Dormitory.objects.filter(join_code=code, status='approved').first()
    if not dorm:
        return Response({'error': 'ไม่พบรหัสเข้าหอนี้ หรือหอพักยังไม่ได้รับอนุมัติ'}, status=400)
    profile = get_profile(user)
    profile.dormitory = dorm
    profile.room_number = str(request.data.get('room_number', '')).strip()
    profile.save()
    return Response({'user': user_payload(user)})


@api_view(['POST'])
@auth_required
def leave_dorm(request):
    profile = get_profile(request.user)
    if role_of(request.user) == 'tenant':
        profile.dormitory = None
        profile.room_number = ''
        profile.save()
    return Response({'user': user_payload(request.user)})


@api_view(['POST'])
@auth_required
def remove_member(request, user_id):
    """เจ้าของหอลบลูกหอออกจากหอของตัวเอง"""
    dorm = dorm_of(request.user)
    if role_of(request.user) != 'owner' or not dorm:
        return Response({'error': 'ไม่มีสิทธิ์'}, status=403)
    profile = UserProfile.objects.filter(user_id=user_id, dormitory=dorm).first()
    if not profile:
        return Response({'error': 'ไม่พบลูกหอคนนี้ในหอของคุณ'}, status=404)
    profile.dormitory = None
    profile.room_number = ''
    profile.save()
    return Response({'message': 'นำลูกหอออกจากหอแล้ว'})


# =====================================================================
# 5) ใบแจ้งซ่อม (MaintenanceTicket)
# =====================================================================
@api_view(['GET', 'POST'])
@auth_required
def ticket_list(request):
    user = request.user

    if request.method == 'POST':
        # ---- ลูกหอสร้างใบแจ้งซ่อมใหม่ ----
        dorm = dorm_of(user)
        if role_of(user) != 'tenant':
            return Response({'error': 'เฉพาะลูกหอเท่านั้นที่แจ้งซ่อมได้'}, status=403)
        if not dorm or dorm.status != 'approved':
            return Response({'error': 'คุณยังไม่ได้เข้าร่วมหอพัก (กรอกรหัสเข้าหอก่อน)'}, status=400)
        title = str(request.data.get('title', '')).strip()
        category = str(request.data.get('category', 'other'))
        if not title:
            return Response({'error': 'กรุณากรอกหัวข้อปัญหา'}, status=400)
        if category not in CATEGORY_LABELS:
            category = 'other'
        priority = request.data.get('priority', 'normal')
        if priority not in PRIORITY_LABELS:
            priority = 'normal'
        ticket = MaintenanceTicket.objects.create(
            dormitory=dorm,
            reporter=user,
            room_number=str(request.data.get('room_number', '')).strip() or get_profile(user).room_number or '-',
            category=category,
            title=title,
            description=str(request.data.get('description', '')).strip(),
            priority=priority,
        )
        save_images(request, ticket)
        return Response(ticket_payload(ticket, detail=True, user=user), status=201)

    # ---- GET: รายการใบแจ้งซ่อม (กรองด้วย ?status= ?category= ?q= ?dorm=) ----
    qs = visible_tickets(user)
    status = request.query_params.get('status')
    category = request.query_params.get('category')
    q = request.query_params.get('q', '').strip()
    dorm_id = request.query_params.get('dorm')
    if status in STATUS_LABELS:
        qs = qs.filter(status=status)
    if category in CATEGORY_LABELS:
        qs = qs.filter(category=category)
    if dorm_id and dorm_id.isdigit():
        qs = qs.filter(dormitory_id=int(dorm_id))
    if q:
        from django.db.models import Q
        code_digits = q.upper().replace('FIX-', '').replace('#', '').strip()
        cond = Q(title__icontains=q) | Q(room_number__icontains=q) | Q(description__icontains=q)
        if code_digits.isdigit():
            cond |= Q(id=int(code_digits))
        qs = qs.filter(cond)
    return Response([ticket_payload(t) for t in qs])


@api_view(['GET', 'PATCH', 'DELETE'])
@auth_required
def ticket_detail(request, pk):
    user = request.user
    ticket = visible_tickets(user).filter(pk=pk).first()    # ถ้าไม่ใช่หอตัวเอง จะหาไม่เจอ (404)
    if not ticket:
        return Response({'error': 'ไม่พบใบแจ้งซ่อม หรือคุณไม่มีสิทธิ์ดู'}, status=404)

    if request.method == 'DELETE':
        # ---- ลูกหอผู้แจ้งยกเลิกใบแจ้งซ่อม (เฉพาะตอนยังรอตรวจสอบ) ----
        if ticket.reporter_id != user.id:
            return Response({'error': 'เฉพาะลูกหอผู้แจ้งซ่อมเท่านั้นที่ยกเลิกใบงานนี้ได้'}, status=403)
        if ticket.status != 'pending':
            return Response({'error': 'ไม่สามารถยกเลิกได้ เนื่องจากเจ้าของหอกำลังดำเนินการหรือซ่อมเสร็จแล้ว'}, status=400)
        ticket.delete()
        return Response({'message': 'ยกเลิกใบแจ้งซ่อมเรียบร้อยแล้ว'})

    if request.method == 'PATCH':
        # ---- เจ้าของหอ/แอดมิน อัปเดตสถานะ + ข้อมูลช่าง ----
        if not can_manage_ticket(user, ticket):
            return Response({'error': 'เฉพาะเจ้าของหอเท่านั้นที่อัปเดตสถานะได้'}, status=403)
        new_status = request.data.get('status')
        if new_status and new_status in STATUS_LABELS and new_status != ticket.status:
            ticket.status = new_status
            TicketComment.objects.create(
                ticket=ticket, user=user, kind='status',
                message=f'เปลี่ยนสถานะเป็น "{STATUS_LABELS[new_status]}"',
            )
        if 'technician_info' in request.data:
            info = str(request.data.get('technician_info', '')).strip()
            if info != ticket.technician_info:
                ticket.technician_info = info
                if info:
                    TicketComment.objects.create(
                        ticket=ticket, user=user, kind='status',
                        message=f'อัปเดตข้อมูลช่าง/เวลานัด: {info}',
                    )
        if request.data.get('priority') in PRIORITY_LABELS:
            ticket.priority = request.data.get('priority')
        ticket.save()

    return Response(ticket_payload(ticket, detail=True, user=user))


@api_view(['POST'])
@auth_required
def ticket_comment(request, pk):
    """เพิ่มคอมเมนต์ (พร้อมรูป) ในใบแจ้งซ่อม - ลูกหอเจ้าของเรื่อง / เจ้าของหอ / แอดมิน"""
    user = request.user
    ticket = visible_tickets(user).filter(pk=pk).first()
    if not ticket:
        return Response({'error': 'ไม่พบใบแจ้งซ่อม'}, status=404)
    message = str(request.data.get('message', '')).strip()
    has_images = bool(request.FILES.getlist('images'))
    if not message and not has_images:
        return Response({'error': 'กรุณาพิมพ์ข้อความหรือแนบรูป'}, status=400)
    comment = TicketComment.objects.create(ticket=ticket, user=user, message=message or '(แนบรูปภาพ)')
    save_images(request, ticket, comment)
    ticket.save()  # อัปเดตเวลา updated_at
    return Response(ticket_payload(ticket, detail=True, user=user), status=201)


# =====================================================================
# 6) ประกาศของหอพัก (Announcement)
# =====================================================================
def announcement_payload(a):
    return {
        'id': a.id,
        'title': a.title,
        'content': a.content,
        'author': a.author.username,
        'dormitory': a.dormitory.name,
        'created_at': a.created_at.isoformat(),
    }


@api_view(['GET', 'POST'])
@auth_required
def announcement_list(request):
    user = request.user
    role = role_of(user)
    dorm = dorm_of(user)

    if request.method == 'POST':
        if role != 'owner' or not dorm or dorm.status != 'approved':
            return Response({'error': 'เฉพาะเจ้าของหอที่ได้รับอนุมัติแล้วเท่านั้น'}, status=403)
        title = str(request.data.get('title', '')).strip()
        content = str(request.data.get('content', '')).strip()
        if not title or not content:
            return Response({'error': 'กรุณากรอกหัวข้อและเนื้อหาประกาศ'}, status=400)
        a = Announcement.objects.create(dormitory=dorm, author=user, title=title, content=content)
        return Response(announcement_payload(a), status=201)

    qs = Announcement.objects.select_related('author', 'dormitory')
    if role != 'admin':
        qs = qs.filter(dormitory=dorm) if dorm else qs.none()
    return Response([announcement_payload(a) for a in qs])


@api_view(['DELETE'])
@auth_required
def announcement_delete(request, pk):
    a = Announcement.objects.select_related('dormitory').filter(pk=pk).first()
    if not a:
        return Response({'error': 'ไม่พบประกาศ'}, status=404)
    if role_of(request.user) != 'admin' and a.dormitory.owner_id != request.user.id:
        return Response({'error': 'ไม่มีสิทธิ์ลบประกาศนี้'}, status=403)
    a.delete()
    return Response({'message': 'ลบประกาศแล้ว'})


# =====================================================================
# 7) สถิติสำหรับ Dashboard (ตัวเลขเปลี่ยนตาม role)
# =====================================================================
@api_view(['GET'])
@auth_required
def stats(request):
    user = request.user
    role = role_of(user)
    tickets = visible_tickets(user)

    data = {
        'role': role,
        'tickets': {
            'total': tickets.count(),
            **{key: tickets.filter(status=key).count() for key in STATUS_LABELS},
            'urgent': tickets.filter(priority='urgent').exclude(status='done').count(),
        },
        'by_category': [
            {'category': key, 'label': label, 'count': tickets.filter(category=key).count()}
            for key, label in CATEGORY_CHOICES
            if tickets.filter(category=key).exists()
        ],
    }
    if role == 'admin':
        User = get_user_model()
        data['dorms'] = {
            'total': Dormitory.objects.count(),
            'pending': Dormitory.objects.filter(status='pending').count(),
            'approved': Dormitory.objects.filter(status='approved').count(),
            'suspended': Dormitory.objects.filter(status='suspended').count(),
        }
        data['users'] = {
            'owners': UserProfile.objects.filter(role='owner').count(),
            'tenants': UserProfile.objects.filter(role='tenant').count(),
            'total': User.objects.count(),
        }
    elif role == 'owner':
        dorm = dorm_of(user)
        data['tenant_count'] = dorm.members.count() if dorm else 0
    return Response(data)


# =====================================================================
# 8) ข้อมูลสาธารณะสำหรับหน้าแรก (ไม่ต้องล็อกอิน — เปิดเฉพาะข้อมูลที่ไม่เป็นความลับ)
# =====================================================================
@api_view(['GET'])
def public_overview(request):
    """ดึงสถิติรวมและรายชื่อหอพักที่ผ่านการอนุมัติแล้วไปแสดงหน้าแรก (ไม่เปิดเผยรหัสเข้าหอหรือข้อมูลลูกหอ)"""
    approved = Dormitory.objects.filter(status='approved').order_by('-created_at')
    dorms_data = []
    for d in approved:
        total_t = d.tickets.count()
        done_t = d.tickets.filter(status='done').count()
        dorms_data.append({
            'id': d.id,
            'name': d.name,
            'address': d.address,
            'phone': d.phone,
            'description': d.description,
            'total_tickets': total_t,
            'done_tickets': done_t,
        })
    return Response({
        'dorm_count': approved.count(),
        'ticket_count': MaintenanceTicket.objects.filter(dormitory__status='approved').count(),
        'done_count': MaintenanceTicket.objects.filter(dormitory__status='approved', status='done').count(),
        'dorms': dorms_data,
    })


@api_view(['GET'])
def public_check_code(request):
    """ตรวจสอบรหัสเข้าหอจากหน้าแรก (ตอบแค่ชื่อหอถ้าผ่านอนุมัติแล้ว)"""
    code = str(request.query_params.get('code', '')).strip().upper()
    if not code:
        return Response({'error': 'กรุณากรอกรหัสเข้าหอ'}, status=400)
    dorm = Dormitory.objects.filter(join_code=code, status='approved').first()
    if not dorm:
        return Response({'error': 'ไม่พบรหัสเข้าหอนี้ หรือหอพักยังไม่ได้รับอนุมัติ'}, status=404)
    return Response({'id': dorm.id, 'name': dorm.name, 'join_code': dorm.join_code})

