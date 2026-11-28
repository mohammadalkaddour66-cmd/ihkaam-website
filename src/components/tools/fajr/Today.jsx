import { Check, Hourglass, Award, Sunrise } from 'lucide-react'
import { stats, afterLabel, isDone, daysLabel } from '../../../tools/fajr/core.js'
import { weekday, WEEKDAYS_AR } from '../../../tools/quran/dates.js'

/* العدّاد في وسط السماء */
export function Count({ kid }) {
  return (
    <div role="progressbar" aria-valuemin={0} aria-valuemax={kid.days} aria-valuenow={kid.done.length} aria-label="التقدّم"
      className="text-center">
      <p className="fajr-count tabular-nums">{kid.done.length}</p>
      <p className="fajr-count-of">من {daysLabel(kid.days)}</p>
    </div>
  )
}

/* الفعل اليومي في منطقة الإبهام: ارتفاعه ثابت تقريباً في كل الحالات فلا تقفز الشاشة */
export function TodayAction({ kid, today, onMark, onUnmark, onCertificate }) {
  const s = stats(kid, today)

  if (s.startsIn) {
    return (
      <div className="fajr-slab">
        <Hourglass size={26} color="#F1CC7C" className="shrink-0" />
        <div>
          <p className="fajr-slab-title">يبدأ تحديك {afterLabel(s.startsIn)}</p>
          <p className="fajr-slab-sub">الفوانيس تُضاء يوماً بيوم.</p>
        </div>
      </div>
    )
  }
  if (s.ended) {
    return (
      <div className="fajr-slab fajr-slab-end flex-col !items-stretch text-center !gap-2">
        <p className="fajr-slab-title">{s.complete ? 'أتممتَ التحدي، ما شاء الله!' : `انتهت المدة: ${s.done} من ${s.total}`}</p>
        {s.done > 0 && <button type="button" onClick={onCertificate} className="fajr-key"><Award size={20} /> <span className="text-[18px] font-black">خذ شهادتك</span></button>}
      </div>
    )
  }
  if (isDone(kid, s.offset)) {
    return (
      <div className="fajr-slab fajr-pop">
        <span className="fajr-seal"><Check size={26} strokeWidth={3} /></span>
        <div className="min-w-0 flex-1">
          <p className="fajr-slab-title">سُجّل فجر اليوم، ما شاء الله</p>
          <p className="fajr-slab-sub">{s.offset === s.total - 1 ? 'هذا آخر أيام التحدي.' : 'نلقاك غداً مع الفجر.'}</p>
        </div>
        <button type="button" onClick={() => onUnmark(s.offset)} className="fajr-ghost">ضغطتُ خطأً</button>
      </div>
    )
  }
  return (
    <button type="button" onClick={() => onMark(s.offset)} className="fajr-key">
      <Sunrise strokeWidth={2.2} className="fajr-key-ico" />
      <span className="text-start">
        <span className="fajr-key-title">صلّيتُ الفجر اليوم</span>
        <span className="fajr-key-sub">اليوم {s.offset + 1} من {s.total} · {WEEKDAYS_AR[weekday(today)]}</span>
      </span>
    </button>
  )
}
