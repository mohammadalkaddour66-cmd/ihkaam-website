import { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { chip } from './ui.js'

/* لوح يصعد من أسفل الشاشة على الهاتف ويتوسطها على الحاسوب. يُستعمل بدل window.confirm
   لأن متصفحات التطبيقات الداخلية قد تحجبها. لا يُرسم إلا في المتصفح. */
export default function Sheet({ title, onClose, children }) {
  const id = useId()
  const ref = useRef(null)
  const close = useRef(onClose)
  useEffect(() => { close.current = onClose })
  useEffect(() => {
    const before = document.activeElement
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    ref.current?.focus()
    const key = (e) => { if (e.key === 'Escape') close.current() }
    window.addEventListener('keydown', key)
    return () => {
      document.body.style.overflow = overflow
      window.removeEventListener('keydown', key)
      before?.focus?.({ preventScroll: true })
    }
  }, [])

  return createPortal(
    <div dir="rtl" className="fixed inset-0 z-[1000] flex items-end sm:items-center justify-center sm:p-4">
      <div className="absolute inset-0" style={{ background: 'rgba(3,6,18,.74)' }} onClick={onClose} aria-hidden />
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1}
        className="fajr-sheet relative w-full sm:max-w-md max-h-[92dvh] overflow-y-auto rounded-t-[26px] sm:rounded-[26px] p-5 pb-7 outline-none">
        <div className="flex items-start justify-between gap-3 mb-3">
          <h2 id={id} className="font-black text-[20px] leading-[1.5] text-[#FBF3E0] pt-1">{title}</h2>
          <button type="button" onClick={onClose} aria-label="إغلاق" className="w-11 h-11 shrink-0 rounded-full grid place-items-center cursor-pointer" style={chip}>
            <X size={19} />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  )
}
