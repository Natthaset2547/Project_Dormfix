'use client'

import { useEffect, useRef, useState } from 'react'
import { ImagePlus, X } from 'lucide-react'
import { textareaCls, outlineBtnCls } from '@/lib/dorm'

// ช่องเลือกรูปหลายรูป + แสดงตัวอย่างรูปก่อนส่ง (ใช้ทั้งตอนแจ้งซ่อมและตอนคอมเมนต์)
export function ImagePicker({
  files,
  onChange,
  max = 10,
  label = 'แนบรูปภาพ',
}: {
  files: File[]
  onChange: (files: File[]) => void
  max?: number
  label?: string
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [previews, setPreviews] = useState<string[]>([])

  useEffect(() => {
    const urls = files.map((f) => URL.createObjectURL(f))
    setPreviews(urls)
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u))
    }
  }, [files])

  function pick(list: FileList | null) {
    if (!list) return
    const next = [...files, ...Array.from(list)].slice(0, max)
    onChange(next)
  }

  function remove(index: number) {
    onChange(files.filter((_, i) => i !== index))
  }

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          pick(e.target.files)
          e.target.value = ''
        }}
      />
      <div className="flex flex-wrap items-center gap-3">
        {previews.map((src, i) => (
          <div key={src} className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" className="size-20 rounded-xl border border-border object-cover" />
            <button
              type="button"
              onClick={() => remove(i)}
              className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full bg-red-500 text-white"
            >
              <X className="size-3" />
            </button>
          </div>
        ))}
        {files.length < max && (
          <button type="button" onClick={() => inputRef.current?.click()} className={outlineBtnCls}>
            <ImagePlus className="size-4" /> {label} ({files.length}/{max})
          </button>
        )}
      </div>
    </div>
  )
}

export { textareaCls }
