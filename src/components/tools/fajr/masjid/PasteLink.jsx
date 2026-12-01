import { useState } from 'react'
import { decodeHash } from '../../../../tools/fajr/masjid/link.js'
import { btn, soft } from '../ui.js'

/* للأيقونة المثبَّتة (خاصة على آيفون: ضغط الرابط يفتح Safari لا الأيقونة): يلصق المستخدم الرسالة
   كلها أو الرابط، ويُستخرج منه جزء الملف. وتقبل عدة روابط معاً (المدير يلصق رسائل المشرفين).
   collapsed: سطر خفيف يفتح الحقل، فلا يزدحم «الإعداد» و«النتائج» */
const FIND = /#g=[zr][A-Za-z0-9_-]+/g

export default function PasteLink({ onTexts, label = 'أو الصق رسالة المدير هنا', action = 'استلم من الرسالة', collapsed = false }) {
  const [open, setOpen] = useState(!collapsed)
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  async function take() {
    const hashes = [...new Set(value.match(FIND) || [])]
    if (!hashes.length) return setError('لم أجد رابطاً في ما لصقته. الصق الرسالة كاملة كما وصلتك.')
    try {
      onTexts(await Promise.all(hashes.map((h) => decodeHash(h))))
      setValue('')
      setError('')
    } catch {
      setError('الرابط ناقص أو تالف. انسخ الرسالة كاملة، أو اطلب إرسالها من جديد.')
    }
  }
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="fm-link w-full justify-center">{label}</button>
  return (
    <div>
      <label htmlFor="fm-paste-link" className="fajr-label block">{label}</label>
      <textarea id="fm-paste-link" className="fajr-field fm-textarea" rows={2} value={value} onChange={(e) => { setValue(e.target.value); setError('') }} placeholder="الصق الرسالة أو الرابط" />
      {error && <p role="alert" className="fm-warn mt-2">{error}</p>}
      <button type="button" onClick={take} disabled={!value.trim()} className={`${btn} w-full mt-2`} style={soft}>{action}</button>
    </div>
  )
}
