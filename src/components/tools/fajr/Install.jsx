import { useEffect, useState } from 'react'
import { Download, Share, SquarePlus, Ellipsis } from 'lucide-react'
import Sheet from './Sheet.jsx'
import { btn, gold } from './ui.js'
import { useInstall } from './useInstall.js'
import { buildLink } from '../../../tools/fajr/link.js'
import { installStore } from '../../../tools/fajr/install.js'

/* يبدأ التثبيت. يعيد true إن لزم عرض الإرشاد */
function startInstall(how, kids) {
  if (how === 'prompt') {
    installStore.install().catch(() => {})
    return false
  }
  /* تقدّم الأطفال يوضع في العنوان، فينتقل مع الأيقونة إلى التطبيق المثبَّت */
  if (kids.length) {
    const hash = new URL(buildLink(window.location.origin, kids)).hash
    window.history.replaceState(window.history.state, '', `${window.location.pathname}${hash}`)
  }
  return true
}

/* بطاقة التثبيت: في الشاشة الأولى، وخياراً تحت زر واتساب في «الحفظ» */
export default function InstallButton({ kids = [] }) {
  const how = useInstall()
  const [guide, setGuide] = useState(false)
  if (!how) return null
  const press = () => { if (startInstall(how, kids)) setGuide(true) }

  return (
    <>
      <button type="button" onClick={press} className="fajr-install">
        <img src="/tools/fajr/icon-192.png" alt="" width="58" height="58" />
        <span className="min-w-0 flex-1 text-start">
          <span className="fajr-install-title">أضف إلى الشاشة الرئيسية</span>
          <span className="fajr-install-sub">أيقونة «رجال الفجر» تفتح التحدي بضغطة</span>
        </span>
        <span className="fajr-install-go" aria-hidden><Download size={20} strokeWidth={2.4} /></span>
      </button>
      {guide && <IOSGuide hasKids={kids.length > 0} onClose={() => setGuide(false)} />}
    </>
  )
}

/* ── النافذة المنبثقة عند الدخول. من أجّلها لا تعود إليه قبل ثلاثة أيام، فلا تقف
   كل صباح بين الطفل وزر يومه ── */
const LATER_KEY = 'ihkaam-fajr-install-later'
const SNOOZE = 3 * 24 * 3600 * 1000
let dismissed = false // يكفي لهذه الزيارة إن منع المتصفح التخزين

function snoozed() {
  if (dismissed) return true
  try { return Date.now() - Number(localStorage.getItem(LATER_KEY) || 0) < SNOOZE } catch { return false }
}
function snooze() {
  dismissed = true
  try { localStorage.setItem(LATER_KEY, String(Date.now())) } catch { /* تخزين ممنوع */ }
}

export function InstallPopup({ kids = [] }) {
  const how = useInstall()
  const [view, setView] = useState('') // '' | ask | guide

  useEffect(() => {
    if (!how || view || snoozed()) return
    const timer = setTimeout(() => setView('ask'), 900)
    return () => clearTimeout(timer)
  }, [how, view])

  if (view === 'guide') return <IOSGuide hasKids={kids.length > 0} onClose={() => setView('')} />
  if (view !== 'ask' || !how) return null

  const later = () => { snooze(); setView('') }
  const accept = () => { snooze(); setView(startInstall(how, kids) ? 'guide' : '') }

  return (
    <Sheet title="ثبّت «رجال الفجر» على شاشتك" onClose={later}>
      <div className="text-center">
        <img src="/tools/fajr/icon-192.png" alt="" width="88" height="88" className="fajr-popup-icon" />
        <p className="fajr-sheet-text mt-3">يفتحه طفلك كأي تطبيق، بضغطة واحدة بعد كل فجر. بلا متجر ولا تسجيل.</p>
      </div>
      <button type="button" onClick={accept} className="fajr-key mt-4">
        <SquarePlus size={26} strokeWidth={2.2} /> <span className="fajr-key-title !text-[19px]">أضف إلى الشاشة الرئيسية</span>
      </button>
      <button type="button" onClick={later} className="fajr-later">ليس الآن</button>
    </Sheet>
  )
}

/* ثلاث خطوات، كلٌّ برسم الزر الذي يُضغط */
function IOSGuide({ hasKids, onClose }) {
  const steps = [
    { t: 'اضغط زر المشاركة', s: 'أسفل Safari (أو داخل زر ⋯)', art: <><Share size={30} color="#4DA3FF" /><Ellipsis size={22} color="rgba(251,243,224,.5)" /></> },
    { t: 'اختر «إضافة إلى الشاشة الرئيسية»', s: 'مرّر القائمة للأسفل إن لم تظهر', art: <span className="fajr-ios-row"><span>إضافة إلى الشاشة الرئيسية</span><SquarePlus size={20} /></span> },
    { t: 'اضغط «إضافة»', s: hasKids ? 'ثم افتح الأيقونة ووافق على «استعد التقدّم»' : 'ثم افتح الأيقونة وأنشئ لوحة طفلك', art: <span className="flex items-center gap-3"><img src="/tools/fajr/apple-touch-icon.png" alt="" width="46" height="46" className="rounded-[11px]" /><span className="fajr-ios-add">إضافة</span></span> },
  ]
  return (
    <Sheet title="أيقونة «رجال الفجر» على آيفون" onClose={onClose}>
      <ol className="space-y-2.5">
        {steps.map((x, i) => (
          <li key={x.t} className="fajr-ios-step">
            <span className="fajr-ios-num" aria-hidden>{i + 1}</span>
            <div className="min-w-0 flex-1">
              <p className="text-[15.5px] leading-[1.6] font-extrabold text-[#FBF3E0]">{x.t}</p>
              <p className="text-[13px] leading-[1.7] text-[rgba(251,243,224,.62)]">{x.s}</p>
              <div className="fajr-ios-art" aria-hidden>{x.art}</div>
            </div>
          </li>
        ))}
      </ol>
      <button type="button" onClick={onClose} className={`${btn} w-full mt-4`} style={gold}>فهمت</button>
    </Sheet>
  )
}
