import { ChevronDown } from 'lucide-react'
import Sheet from '../Sheet.jsx'
import { dayIndex, dayStatus, presentCount, defaultDate } from '../../../../tools/fajr/masjid/core.js'
import { addDays, weekday, formatNumeric, WEEKDAYS_AR } from '../../../../tools/quran/dates.js'

const dayName = (date) => `${WEEKDAYS_AR[weekday(date)]} ${formatNumeric(date)}`

/* زر اليوم، ويفتح أيام الحملة حتى اليوم (الأحدث أولاً، والقادم لا يظهر). النقطة: أيام لم تُسجَّل.
   onDate(null) = تابِع اليوم. وبعد انتهاء الحملة (ended) لا يوم جارياً: كل اختيار صريح، وclosed
   حين لم يُختر بعد */
export default function DayNav({ campaign, group, today, date, onDate, missed, open, onOpen, ended, closed }) {
  const home = defaultDate(campaign, today)
  const started = today >= campaign.start
  const days = []
  if (open) for (let d = home; d >= campaign.start; d = addDays(d, -1)) days.push(d)

  function choose(d) {
    onDate(!ended && d === home ? null : d)
    onOpen(false)
    window.scrollTo({ top: 0 })
  }

  return (
    <>
      <button type="button" onClick={() => onOpen(true)} disabled={!started} aria-haspopup="dialog" className="fm-pick-btn is-day">
        <span aria-live="polite">{closed ? 'انتهت الحملة' : <>اليوم {dayIndex(campaign, date) + 1} <small>من {campaign.days}</small></>}</span>
        <span className="flex items-center gap-2 shrink-0">
          {missed.length > 0 && <i className="fm-dot" role="img" aria-label={`أيام لم تُسجَّل: ${missed.length}`} />}
          <ChevronDown size={17} aria-hidden />
        </span>
      </button>
      {open && (
        <Sheet title="أيام الحملة" onClose={() => onOpen(false)}>
          <ul className="fm-rows">
            {days.map((d) => {
              const status = dayStatus(group, d)
              const [tone, label] = status === 'on' ? ['is-hero', `حضر ${presentCount(group, d)}`]
                : status === 'off' ? ['is-out', 'لم يُعقد']
                  : d === today ? ['is-out', 'لم يُسجَّل بعد'] : ['is-going', 'لم يُسجَّل']
              return (
                <li key={d}>
                  <button type="button" onClick={() => choose(d)} aria-current={!closed && d === date ? 'date' : undefined} className="fm-pickrow">
                    <span className="min-w-0 flex-1">
                      <b>اليوم {dayIndex(campaign, d) + 1}</b>
                      <small>{dayName(d)}{d === today ? ' · اليوم' : ''}</small>
                    </span>
                    <span className={`fm-tag ${tone}`}>{label}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </Sheet>
      )}
    </>
  )
}
