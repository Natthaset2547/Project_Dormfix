from django.contrib import admin

from .models import (
    Announcement,
    Dormitory,
    MaintenanceTicket,
    TicketComment,
    TicketImage,
    UserProfile,
)


@admin.register(Dormitory)
class DormitoryAdmin(admin.ModelAdmin):
    list_display = ('name', 'owner', 'status', 'join_code', 'created_at')
    list_filter = ('status',)


@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    list_display = ('user', 'role', 'dormitory', 'room_number')
    list_filter = ('role',)


@admin.register(MaintenanceTicket)
class MaintenanceTicketAdmin(admin.ModelAdmin):
    list_display = ('id', 'title', 'dormitory', 'room_number', 'status', 'priority', 'created_at')
    list_filter = ('status', 'category', 'dormitory')


admin.site.register(TicketComment)
admin.site.register(TicketImage)
admin.site.register(Announcement)
