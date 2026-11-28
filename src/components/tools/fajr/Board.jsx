import { useEffect, useRef } from 'react'
import { Settings2 } from 'lucide-react'
import { Lantern, LanternDefs } from './Lantern.jsx'
import { cellState, dayDate, endDate, todayOffset, daysLabel } from '../../../tools/fajr/core.js'
import { weekday, WEEKDAYS_AR, formatNumeric } from '../../../tools/quran/dates.js'
import DateRange from './DateRange.jsx'

/* قسم «الأيام»: كل صفٍّ أسبوع بسبعة فوانيس معلّقة على حبل واحد، وكل فانوس هو زر يومه.
   المنجز مضاء، واليوم يتوهّج، والفائت محدَّد يُعلَّم بالضغط، والقادم خافت مقفل. */

const ORD = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر']
const weekName = (w) => `الأسبوع ${ORD[w] || w + 1}`
const WORD = { done: 'منجز', today: 'اليوم', missed: 'لم يُعلَّم', locked: 'لم يأتِ بعد' }

export function DaysView({ kid, today, onMark, onUnmark, onEdit }) {
  const t = todayOffset(kid, today)
  const passed = Math.min(Math.max(t, 0), kid.days) // أيام مضت قبل اليوم
  const done = kid.done.length
  const missed = Array.from({ length: passed }, (_, i) => i).filter((i) => !kid.done.includes(i)).length
  const left = kid.days - done - missed
  const weeks = Math.ceil(kid.days / 7)
  const current = Math.min(weeks - 1, Math.max(0, Math.floor(t / 7)))
  const here = useRef(null)

  /* يفتح القسم على أسبوع اليوم */
  useEffect(() => {
    if (current > 0) here.current?.scrollIntoView({ block: 'nearest' })
  }, [current, kid.id])

  return (
    <div className="fajr-pane">
      {/* تدرّجات الفوانيس مرة واحدة لكل ما في القسم */}
      <svg className="fajr-defs" width="0" height="0" aria-hidden focusable="false"><LanternDefs /></svg>
      <header className="fajr-head">
        <div className="min-w-0">
          <h2>أيام التحدي</h2>
          <p>مدة التحدي {daysLabel(kid.days)}</p>
        </div>
        <button type="button" onClick={onEdit} className="fajr-chip-btn"><Settings2 size={17} /> تعديل</button>
      </header>

      <DateRange start={kid.start} end={endDate(kid)} />

      <div className="fajr-panel fajr-tally-panel">
        <ul className="fajr-tally">
          <li><Swatch st="done" /><b>{done}</b><span>منجزة</span></li>
          <li><Swatch st="missed" /><b>{missed}</b><span>فاتت</span></li>
          <li><Swatch st="locked" /><b>{left}</b><span>باقية</span></li>
        </ul>
        <div className="fajr-meter" aria-hidden><i style={{ width: `${(done / kid.days) * 100}%` }} /></div>
      </div>

      {Array.from({ length: weeks }, (_, w) => (
        <Week key={w} w={w} kid={kid} today={today} isNow={w === current && t >= 0 && t < kid.days}
          ref={w === current ? here : undefined} onMark={onMark} onUnmark={onUnmark} />
      ))}

      <p className="fajr-note">صلّيتَ يوماً ولم تعلّمه؟ اضغط فانوسه فيضيء. والأيام القادمة تُفتح في وقتها.</p>
    </div>
  )
}

/* فانوس صغير يشرح حالات الشبكة بجانب الأرقام */
function Swatch({ st }) {
  return (
    <svg className="fajr-swatch" viewBox="-15 0 30 55" overflow="visible" aria-hidden>
      <Lantern st={st} />
    </svg>
  )
}

function Week({ w, kid, today, isNow, ref, onMark, onUnmark }) {
  const first = w * 7
  const days = Array.from({ length: Math.min(7, kid.days - first) }, (_, j) => first + j)
  const states = days.map((i) => cellState(kid, i, today))
  const lit = states.filter((s) => s === 'done').length

  return (
    <section ref={ref} className={`fajr-panel fajr-wk${isNow ? ' is-now' : ''}`} aria-label={`${weekName(w)}: ${lit} من ${days.length}`}>
      <div className="fajr-wk-head">
        <h3>{weekName(w)}</h3>
        {isNow && <span className="fajr-badge">هذا الأسبوع</span>}
        <span className="fajr-wk-count">{lit} من {days.length}</span>
      </div>
      <ol className="fajr-grid">
        {days.map((i, j) => {
          const st = states[j]
          const d = dayDate(kid, i)
          return (
            <li key={i}>
              <button type="button" disabled={st === 'locked'} aria-pressed={st === 'done'}
                aria-label={`اليوم ${i + 1}، ${WEEKDAYS_AR[weekday(d)]} ${formatNumeric(d)}: ${WORD[st]}`}
                onClick={() => (st === 'done' ? onUnmark(i) : onMark(i))}
                className={`fajr-day is-${st}`}>
                {/* المفتاح يتبع الحالة، فيومض الفانوس لحظة إضاءته */}
                <svg key={st} viewBox="-16 -7 32 62" overflow="visible" className="fajr-day-lamp" aria-hidden>
                  <path d="M0-7V1" stroke="rgba(236,200,130,.55)" strokeWidth=".9" />
                  <Lantern n={i + 1} st={st} />
                </svg>
              </button>
              <span className="fajr-day-date" aria-hidden>{st === 'today' ? 'اليوم' : `${+d.split('-')[2]}/${+d.split('-')[1]}`}</span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
