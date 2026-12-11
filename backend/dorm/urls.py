from django.urls import path

from . import views

# URL ทั้งหมดขึ้นต้นด้วย /api/ (ดู backend_api/urls.py)
urlpatterns = [
    # --- ระบบสมาชิก ---
    path('auth/csrf/', views.csrf_token),
    path('auth/register/', views.register),
    path('auth/login/', views.login_view),
    path('auth/logout/', views.logout_view),
    path('auth/me/', views.current_user),
    path('auth/update-profile/', views.update_profile),
    path('auth/delete-account/', views.delete_account),

    # --- จัดการแอดมินระบบกลาง (จำกัดโควตา) และรายชื่อผู้ใช้ ---
    path('admins/', views.admin_list),
    path('admins/<int:user_id>/', views.admin_remove),
    path('users/', views.user_list),
    path('users/<int:user_id>/', views.user_delete),
    path('users/<int:user_id>/active/', views.user_set_active),

    # --- หอพัก ---
    path('dorms/', views.dorm_list),                          # แอดมิน: ดูหอทั้งหมด
    path('dorms/<int:pk>/status/', views.dorm_set_status),    # แอดมิน: อนุมัติ/ระงับ
    path('dorm/me/', views.dorm_me),                          # หอของฉัน
    path('dorm/join/', views.join_dorm),                      # ลูกหอกรอกรหัสเข้าหอ
    path('dorm/leave/', views.leave_dorm),
    path('dorm/members/<int:user_id>/remove/', views.remove_member),

    # --- ใบแจ้งซ่อม ---
    path('tickets/', views.ticket_list),                      # GET รายการ / POST แจ้งซ่อมใหม่
    path('tickets/<int:pk>/', views.ticket_detail),           # GET รายละเอียด / PATCH อัปเดตสถานะ
    path('tickets/<int:pk>/comments/', views.ticket_comment), # POST คอมเมนต์ + รูป

    # --- ประกาศ + สถิติ ---
    path('announcements/', views.announcement_list),
    path('announcements/<int:pk>/', views.announcement_delete),
    path('stats/', views.stats),

    # --- หน้าแรก (สาธารณะ ไม่ต้องล็อกอิน) ---
    path('public/overview/', views.public_overview),
    path('public/check-code/', views.public_check_code),
]
