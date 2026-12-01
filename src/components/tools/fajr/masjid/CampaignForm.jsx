import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { btn, gold } from '../ui.js'
import { DEFAULT_DAYS, DEFAULT_NEED, LIMITS, cleanText, isDate } from '../../../../tools/fajr/masjid/core.js'
import { addDays, weekday, formatNumeric, WEEKDAYS_AR } from '../../../../tools/quran/dates.js'

/* بيانات الحملة. عند إنشائها: الاسم وتاريخ البداية، والمدة والشرط بقيمة جاهزة خلف «تغيير». وعند التعديل تظهر كلها */
export default function CampaignForm({ initial, today, submitLabel, onSubmit }) {
  const [name, setName] = useState(initial?.name || '')
  const [start, setStart] = useState(initial?.start || today)
  const [days, setDays] = useState(String(initial?.days ?? DEFAULT_DAYS))
  const [need, setNeed] = useState(String(initial?.need ?? DEFAULT_NEED))
  const [error, setError] = useState('')
  const [more, setMore] = useState(!!initial)

  function submit(e) {
    e.preventDefault()
    const d = Number(days)
    const n = Number(need)
    if (!cleanText(name, LIMITS.titleMax)) return setError('اكتب اسم المسجد أو الحملة.')
    if (!Number.isInteger(d) || d < 1 || d > LIMITS.maxDays || !Number.isInteger(n) || n < 1 || n > d) setMore(true)
    if (!isDate(start)) return setError('اختر تاريخ البداية.')
    if (!Number.isInteger(d) || d < 1 || d > LIMITS.maxDays) return setError(`المدة من 1 إلى ${LIMITS.maxDays} يوماً.`)
    if (!Number.isInteger(n) || n < 1 || n > d) return setError('شرط البطل رقم من 1 إلى عدد أيام المدة.')
    setError('')
    onSubmit({ name, start, days: d, need: n })
  }

  const allowed = Number(days) - Number(need)
  /* تاريخ البداية ظاهرٌ دائماً: خطؤه لا يصل المشرفين إلا بملف جديد */
  const length = Number(days)
  const when = isDate(start) && Number.isInteger(length) && length >= 1 && length <= LIMITS.maxDays
    ? `${start === today ? 'تبدأ اليوم' : `${start > today ? 'تبدأ' : 'بدأت'} ${WEEKDAYS_AR[weekday(start)]} ${formatNumeric(start)}`} · آخر فجر ${formatNumeric(addDays(start, length - 1))}`
    : ''
  const startField = (
    <div>
      <label htmlFor="fm-start" className="fajr-label block">أول فجر في الحملة</label>
      <input id="fm-start" type="date" className="fajr-field" value={start} onChange={(e) => setStart(e.target.value)} />
      {when && <p className="fajr-hint" aria-live="polite">{when}</p>}
    </div>
  )

  return (
    <form onSubmit={submit} noValidate className="space-y-3.5">
      <div>
        <label htmlFor="fm-name" className="fajr-label block">اسم المسجد أو الحملة</label>
        <input id="fm-name" className="fajr-field" value={name} onChange={(e) => setName(e.target.value)} maxLength={LIMITS.titleMax} placeholder="مسجد الإيمان" autoComplete="off" />
      </div>
      {startField}
      {!initial && (
        <button type="button" onClick={() => setMore((v) => !v)} aria-expanded={more} className="fajr-more">
          <span>المدة {days} يوماً · البطل من حضر {need}</span>
          <span className="fajr-more-go">{more ? 'إخفاء' : 'تغيير'} <ChevronDown size={16} className={more ? 'rotate-180' : ''} /></span>
        </button>
      )}
      {more && (
        <div className="space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="fm-days" className="fajr-label block">المدة (يوماً)</label>
              <input id="fm-days" type="number" inputMode="numeric" min="1" max={LIMITS.maxDays} className="fajr-field tabular-nums" value={days} onChange={(e) => setDays(e.target.value)} />
            </div>
            <div>
              <label htmlFor="fm-need" className="fajr-label block">البطل من حضر</label>
              <input id="fm-need" type="number" inputMode="numeric" min="1" max={days} className="fajr-field tabular-nums" value={need} onChange={(e) => setNeed(e.target.value)} />
            </div>
          </div>
          {allowed >= 0 && <p className="fajr-hint">الغياب المسموح: {allowed === 0 ? 'لا شيء' : `${allowed} من ${days}`}. ويوم لا يُعقد فيه تفقّد لا يُحسب للطفل ولا عليه.</p>}
        </div>
      )}
      {error && <p role="alert" className="fm-error">{error}</p>}
      <button type="submit" className={`${btn} w-full`} style={gold}>{submitLabel}</button>
    </form>
  )
}
