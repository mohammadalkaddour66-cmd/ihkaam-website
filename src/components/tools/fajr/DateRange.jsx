import { weekday, WEEKDAYS_AR, formatNumeric } from '../../../tools/quran/dates.js'

/* بداية التحدي ونهايته بالأرقام (28/11/2026)، وفوق كلٍّ منهما «من» و«إلى».
   اسم اليوم يظهر حيث يتّسع له العرض (.fajr-weekday). */
export default function DateRange({ start, end }) {
  return (
    <dl className="fajr-range">
      {[['من', start], ['إلى', end]].map(([label, d]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd><span className="fajr-weekday">{WEEKDAYS_AR[weekday(d)]} </span><bdi dir="ltr">{formatNumeric(d)}</bdi></dd>
        </div>
      ))}
    </dl>
  )
}
