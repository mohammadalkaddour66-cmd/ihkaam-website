import { useEffect, useState } from 'react'
import { Download, SquarePlus, X } from 'lucide-react'
import { useInstallAction } from './useInstallAction.jsx'

/* ── التثبيت من قلب الأداة، لا من إعدادات المتصفح: بطاقة في أول صفحة، وشريط صغير داخل الأداة
   حتى تُثبَّت. على أندرويد ضغطة واحدة إن عرض المتصفح نافذته، وإلا شرح مرسوم من قائمة المتصفح ── */

/* بطاقة الصفحة الأولى: لا تُغلق، فهي أهم خطوة قبل إدخال الأسماء */
export function InstallCard() {
  const { how, press, sheet } = useInstallAction()
  if (!how) return null
  return (
    <>
      <button type="button" onClick={press} className="fajr-install fm-install-card">
        <img src="/tools/fajr/icon-192.png" alt="" width="58" height="58" />
        <span className="min-w-0 flex-1 text-start">
          <span className="fajr-install-title">ثبّت الأداة على شاشتك أولاً</span>
          <span className="fajr-install-sub">{how === 'ios' ? 'قبل إدخال الأسماء: أيقونة تفتحها بضغطة' : 'أيقونة تفتحها بضغطة، وتعمل بلا نت'}</span>
        </span>
        <span className="fajr-install-go" aria-hidden><Download size={20} strokeWidth={2.4} /></span>
      </button>
      {sheet}
    </>
  )
}

/* شريط داخل الأداة: يُغلق، ويعود بعد ثلاثة أيام إن لم تُثبَّت */
const LATER_KEY = 'ihkaam-fajr-masjid-install-later'
const SNOOZE = 3 * 24 * 3600 * 1000
let dismissed = false
const snoozed = () => {
  if (dismissed) return true
  try { return Date.now() - Number(localStorage.getItem(LATER_KEY) || 0) < SNOOZE } catch { return false }
}

export function InstallBar() {
  const { how, press, sheet } = useInstallAction()
  const [hidden, setHidden] = useState(false)
  const [late, setLate] = useState(false) // بعد الإقلاع: لا يقفز الشريط تحت الإصبع
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), 1200)
    return () => clearTimeout(timer)
  }, [])
  if (!how || hidden || !late || snoozed()) return null
  const close = () => {
    dismissed = true
    try { localStorage.setItem(LATER_KEY, String(Date.now())) } catch { /* تخزين ممنوع */ }
    setHidden(true)
  }
  return (
    <div className="fm-install-bar">
      <button type="button" onClick={press} className="fm-install-bar-go"><SquarePlus size={18} aria-hidden /> ثبّت الأداة على شاشتك</button>
      <button type="button" onClick={close} className="fm-install-bar-x" aria-label="لاحقاً"><X size={16} aria-hidden /></button>
      {sheet}
    </div>
  )
}
