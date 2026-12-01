'use client'

import { useCallback, useEffect, useState } from 'react'
import { api, type Me } from '@/lib/api'

// Hook ดึงข้อมูลผู้ใช้ที่ล็อกอินอยู่ (ถ้ายังไม่ล็อกอิน me = null)
export function useMe() {
  const [me, setMe] = useState<Me | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    try {
      const data = await api<{ user: Me }>('/auth/me/')
      setMe(data.user)
    } catch {
      setMe(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { me, loading, refresh, setMe }
}
