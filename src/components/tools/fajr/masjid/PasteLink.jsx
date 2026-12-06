import { useState } from 'react'
import { readLinks } from '../../../../tools/fajr/masjid/link.js'
import { btn, soft } from '../ui.js'

/* للأيقونة المثبَّتة (خاصة على آيفون: ضغط الرابط يفتح Safari لا الأيقونة): يلصق المستخدم الرسالة
   كلها أو الرابط، ويُستخرج منه جزء الملف. وتقبل عدة روابط معاً (المدير يلصق رسائل المشرفين)،
   والتالف منها يُذكر برقمه في المعاينة ولا يمنع السليم. وإن تلفت كلها بقي النص في الحقل.
   collapsed: سطر خفيف يفتح الحقل، فلا يزدحم «الإعداد» و«النتائج» */
export default function PasteLink({ onFiles, label = 'أو الصق رسالة المدير هنا', action = 'استلم من الرسالة', collapsed = false }) {
  const [open, setOpen] = useState(!collapsed)
  const [value, setValue] = useState('')
  const [errors, setErrors] = useState([])
  const [busy, setBusy] = useState(false)
  async function take() {
    setBusy(true)
    const links = await readLinks(value)
    setBusy(false)
    if (!links.length) return setErrors(['لم أجد رابطاً في ما لصقته. الصق الرسالة كاملة كما وصلتك.'])
    const name = (n) => `رابط ${n}`
    if (links.every((l) => l.error)) return setErrors(links.map((l) => (links.length > 1 ? `${name(l.n)}: ${l.error}` : l.error)))
    onFiles(links.map(({ n, text, error }) => ({ name: name(n), text, error })))
    setValue('')
    setErrors([])
  }
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="fm-link w-full justify-center">{label}</button>
  return (
    <div>
      <label htmlFor="fm-paste-link" className="fajr-label block">{label}</label>
      <textarea id="fm-paste-link" className="fajr-field fm-textarea" rows={2} value={value} onChange={(e) => { setValue(e.target.value); setErrors([]) }} placeholder="الصق الرسالة أو الرابط" />
      {errors.length > 0 && <div role="alert" className="fm-warn mt-2">{errors.map((e) => <p key={e}>{e}</p>)}</div>}
      <button type="button" onClick={take} disabled={busy || !value.trim()} className={`${btn} w-full mt-2`} style={soft}>{action}</button>
    </div>
  )
}
