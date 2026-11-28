import { useId, useState } from 'react'
import { addDays } from '../../../tools/quran/dates.js'
import DateRange from './DateRange.jsx'
import { DURATIONS, DEFAULT_DAYS, LIMITS, cleanName, daysLabel, isDate } from '../../../tools/fajr/core.js'
import { chip, gold } from './ui.js'

function Chips({ label, value, onChange, options, cols }) {
  const id = useId()
  return (
    <div>
      <div id={id} className="fajr-label">{label}</div>
      <div role="radiogroup" aria-labelledby={id} className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {options.map(([v, t]) => (
          <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)}
            className="rounded-xl min-h-[48px] px-1 text-[15px] font-extrabold cursor-pointer tabular-nums"
            style={value === v ? gold : chip}>
            {t}
          </button>
        ))}
      </div>
    </div>
  )
}

/* إعداد لوحة طفل (أو تعديلها): الاسم، والمدة، وتاريخ البداية. كلها بقيمة جاهزة إلا الاسم. */
export default function KidForm({ initial, today, onSubmit, submitLabel }) {
  const id = useId()
  const [name, setName] = useState(initial?.name || '')
  const [pick, setPick] = useState(() => (!initial ? DEFAULT_DAYS : DURATIONS.includes(initial.days) ? initial.days : 'custom'))
  const [custom, setCustom] = useState(() => (initial ? String(initial.days) : '21'))
  const [when, setWhen] = useState(initial ? 'other' : 'today')
  const [date, setDate] = useState(initial?.start || today)
  const [gift, setGift] = useState(initial?.gift || '')
  const [error, setError] = useState('')

  const days = pick === 'custom' ? Number(custom) : pick
  const daysOk = Number.isInteger(days) && days >= LIMITS.minDays && days <= LIMITS.maxDays
  const start = when === 'today' ? today : when === 'tomorrow' ? addDays(today, 1) : date
  const startOk = isDate(start)

  function submit(e) {
    e.preventDefault()
    if (!cleanName(name)) return setError('اكتب اسم البطل أولاً')
    if (!daysOk) return setError(`المدة المخصصة من ${LIMITS.minDays} إلى ${LIMITS.maxDays} يوماً`)
    if (!startOk) return setError('اختر تاريخ البداية')
    setError('')
    onSubmit({ name, days, start, gift })
  }

  return (
    <form onSubmit={submit} className="space-y-5" noValidate>
      <div>
        <label htmlFor={`${id}n`} className="fajr-label block">اسم البطل</label>
        <input id={`${id}n`} type="text" value={name} onChange={(e) => { setName(e.target.value); setError('') }}
          maxLength={LIMITS.nameMax} placeholder="الاسم الأول يكفي" autoComplete="off" enterKeyHint="done" className="fajr-field" />
      </div>

      <Chips label="مدة التحدي (بالأيام)" value={pick} onChange={setPick} cols={5}
        options={[...DURATIONS.map((d) => [d, String(d)]), ['custom', 'غيرها']]} />
      {pick === 'custom' && (
        <input type="number" inputMode="numeric" min={LIMITS.minDays} max={LIMITS.maxDays} value={custom} aria-label="عدد أيام المدة المخصصة"
          onChange={(e) => { setCustom(e.target.value); setError('') }} className="fajr-field" />
      )}

      <Chips label="يبدأ من" value={when} onChange={setWhen} cols={3}
        options={[['today', 'اليوم'], ['tomorrow', 'غداً'], ['other', 'تاريخ آخر']]} />
      {when === 'other' && (
        <input type="date" value={date} aria-label="تاريخ البداية" min={addDays(today, -400)} max={addDays(today, 90)}
          onChange={(e) => { setDate(e.target.value); setError('') }} className="fajr-field" />
      )}

      <div>
        <label htmlFor={`${id}g`} className="fajr-label block">هدية البطل عند إتمام التحدي (اختياري)</label>
        <input id={`${id}g`} type="text" value={gift} onChange={(e) => setGift(e.target.value)}
          maxLength={LIMITS.giftMax} placeholder="رحلة، لعبة، دراجة، أكلة يحبها..." autoComplete="off" enterKeyHint="done" className="fajr-field" aria-describedby={`${id}gh`} />
        <p id={`${id}gh`} className="fajr-hint">تنفتح بإتمام الأيام كلها، ولكم فتحها عند انتهاء المدة.</p>
      </div>

      {daysOk && startOk && (
        <div className="fajr-summary" aria-live="polite">
          <p className="mb-2 text-center">مدة التحدي {daysLabel(days)}</p>
          <DateRange start={start} end={addDays(start, days - 1)} />
        </div>
      )}
      {initial && <p className="text-[13px] leading-[1.8] text-[rgba(251,243,224,.65)]">الأيام المعلَّمة تبقى على تواريخها، وما وقع منها خارج المدة الجديدة يُحذف.</p>}
      {error && <p role="alert" className="text-[14px] font-bold text-[#FFB4A0]">{error}</p>}
      <button type="submit" className="fajr-key fajr-key-sm !mt-5"><span className="fajr-key-title">{submitLabel}</span></button>
    </form>
  )
}
