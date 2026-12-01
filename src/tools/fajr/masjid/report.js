// نص رسالة واتساب ووسوم الحالة. الرسالة بالعدد وأسماء الحاضرين (بقرار المالك)، ولا يُذكر
// الغائبون. وبلا رموز تعبيرية: قد تفسد عند تسليم رابط wa.me على بعض الأجهزة.
import { formatNumeric } from '../../quran/dates.js'
import { liveKids, dayIndex, dayStatus, presentSet } from './core.js'

export const dayTitle = (c, date) => `فجر اليوم ${dayIndex(c, date) + 1} من ${c.days} (${formatNumeric(date)})`

/* «حضر 3 من 4» وتحتها أسماء الحاضرين بترتيب أرقامهم */
function attendance(g, date) {
  const present = presentSet(g, date)
  const kids = liveKids(g)
  const names = kids.filter((k) => present.has(k.id)).map((k, i) => `${i + 1}. ${k.name}`)
  if (!names.length) return `لم يحضر أحد من ${kids.length}.`
  return [`حضر ${names.length} من ${kids.length}:`, ...names].join('\n')
}

export function dayReport(c, g, date) {
  const status = dayStatus(g, date)
  const line = status === 'off' ? 'لم يُعقد تفقّد في هذا اليوم.'
    : status === 'on' ? attendance(g, date)
      : 'لم يُسجَّل التفقّد بعد.'
  return `رجال الفجر: ${c.name}\nمجموعة ${g.name}\n${dayTitle(c, date)}\n\n${line}`
}

export const waLink = (text) => `https://wa.me/?text=${encodeURIComponent(text)}`

/* من لم يبلغ الشرط بعد وما زال يمكنه: بلا وسم */
export const STATUS_LABEL = { hero: 'بطل', going: '', out: 'فاته الشرط' }
