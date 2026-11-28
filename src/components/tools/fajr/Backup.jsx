import { useState } from 'react'
import { MessageCircle, Copy, Check, ExternalLink } from 'lucide-react'
import Sheet from './Sheet.jsx'
import { btn, primary, soft, gold, chip } from './ui.js'
import { track } from './track.js'
import { buildLink } from '../../../tools/fajr/link.js'

const message = (kids, link) => `نسخة احتياطية من «رجال الفجر» (${kids.map((k) => k.name).join('، ')})\nافتحها من أي متصفح أو جهاز ليعود التقدّم:\n${link}`

/* يضع بيانات اللوحات في شريط العنوان: فتنتقل مع «فتح في المتصفح» ومع أيقونة الشاشة الرئيسية */
const putInAddressBar = (link) => window.history.replaceState(window.history.state, '', `${window.location.pathname}${new URL(link).hash}`)

function CopyLink({ link, label }) {
  const [state, setState] = useState('') // '' | copied | manual
  async function copy() {
    try { await navigator.clipboard.writeText(link); setState('copied') }
    catch { setState('manual') }
  }
  return (
    <div>
      <button type="button" onClick={copy} className={`${btn} w-full`} style={soft}>
        {state === 'copied' ? <Check size={18} /> : <Copy size={18} />} {state === 'copied' ? 'نُسخ الرابط' : label}
      </button>
      {state === 'manual' && (
        <input readOnly dir="ltr" value={link} aria-label="رابطك: اضغط مطوّلاً وانسخه" onFocus={(e) => e.target.select()}
          className="fajr-input mt-2" />
      )}
    </div>
  )
}

/* الحفظ الاحتياطي بلا خادم: رابط فيه التقدّم يرسله الأهل لأنفسهم على واتساب */
export default function Backup({ kids }) {
  const link = buildLink(window.location.origin, kids)
  return (
    <a href={`https://wa.me/?text=${encodeURIComponent(message(kids, link))}`} target="_blank" rel="noopener noreferrer"
      onClick={() => track('backup')} className="fajr-key fajr-wa">
      <MessageCircle size={32} strokeWidth={2.1} className="shrink-0" />
      <span className="text-start">
        <span className="fajr-key-title">احفظ تقدّمك على واتساب</span>
        <span className="fajr-key-sub">رابط ترسله لنفسك، وبه تعود أيامك</span>
      </span>
    </a>
  )
}

function Steps({ items }) {
  return (
    <ol className="space-y-2">
      {items.map((t, i) => (
        <li key={t} className="flex items-start gap-3 rounded-2xl px-3.5 py-3" style={chip}>
          <span className="w-7 h-7 shrink-0 rounded-full grid place-items-center text-[13px] font-black" style={gold}>{i + 1}</span>
          <span className="text-[14.5px] leading-[1.85] font-bold text-[#FBF3E0]">{t}</span>
        </li>
      ))}
    </ol>
  )
}

/* تنبيه المتصفح الداخلي (إنستغرام وفيسبوك) في أعلى الصفحة، وطريقة الخروج منه */
export function InAppBanner({ env, kids }) {
  const [open, setOpen] = useState(false)
  const has = kids.length > 0
  const link = has ? buildLink(window.location.origin, kids) : `${window.location.origin}/fajr`
  const browser = env.ios ? 'Safari' : 'Chrome'
  return (
    <div role="region" aria-label="تنبيه المتصفح" className="px-4 py-3" style={{ background: '#E0B562', color: '#14193A' }}>
      <div className="max-w-[560px] mx-auto flex items-center gap-3">
        <p className="flex-1 text-[13.5px] leading-[1.7] font-bold">لحفظ تقدّم أطفالك بأمان، افتح الصفحة في متصفحك (Chrome أو Safari)</p>
        <button type="button" onClick={() => { if (has) putInAddressBar(link); setOpen(true) }}
          className="shrink-0 rounded-xl px-3.5 min-h-[44px] text-[13.5px] font-black cursor-pointer" style={primary}>كيف؟</button>
      </div>
      {open && (
        <Sheet title={has ? 'انقل تقدّمك إلى المتصفح' : `افتح الصفحة في ${browser}`} onClose={() => setOpen(false)}>
          <Steps items={[
            env.ios ? `اضغط ⋯ في أعلى شاشة ${env.app}.` : `اضغط ⋮ في أعلى شاشة ${env.app}.`,
            'اختر «فتح في المتصفح الخارجي».',
            has ? 'في المتصفح اضغط «استعد التقدّم».' : 'أنشئ لوحة طفلك هناك.',
          ]} />
          {env.android && !has && (
            <a href="intent://ihkaam.app/fajr#Intent;scheme=https;package=com.android.chrome;end" className={`${btn} w-full mt-3`} style={gold}>
              <ExternalLink size={18} /> افتح في Chrome
            </a>
          )}
          <p className="text-[13.5px] leading-[1.8] text-[rgba(251,243,224,.65)] mt-4 mb-2">لم تجد الخيار؟ انسخ الرابط والصقه في {browser}.</p>
          <CopyLink link={link} label="انسخ الرابط" />
        </Sheet>
      )}
    </div>
  )
}
