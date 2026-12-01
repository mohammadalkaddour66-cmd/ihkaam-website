import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import ImportButton from './ImportButton.jsx'
import PasteLink from './PasteLink.jsx'
import { gold } from '../ui.js'
import { liveGroups, standing } from '../../../../tools/fajr/masjid/core.js'
import { STATUS_LABEL } from '../../../../tools/fajr/masjid/report.js'

/* «النتائج»: شاشة المدير. استلام ملفات المشرفين، ثم نتائج المجموعات وحدها، بلا تواريخ ولا
   متابعة يومية. تعرض ما على هذا الجهاز */
export default function Results({ campaign, onFiles }) {
  const groups = liveGroups(campaign)
  const [shown, setShown] = useState('')

  return (
    <>
      <div>
        <ImportButton onFiles={onFiles} multiple label="استلم ملفات المشرفين" style={gold} />
        <PasteLink collapsed label="أو الصق رسائل المشرفين" action="استلم من الرسائل" onTexts={(texts) => onFiles(texts.map((text, i) => ({ name: `رابط ${i + 1}`, text })))} />
        <p className="fajr-hint text-center">يصلك من كل مشرف رابط، تضغطه في واتساب فتفتح الأداة. وكل رسالة تحمل الأيام السابقة كلها، فيكفي جمعها أسبوعياً أو في نهاية الحملة.</p>
      </div>

      {!groups.length && (
        <div className="fajr-panel text-center space-y-2">
          <p className="fm-title">لا مجموعات بعد</p>
          <p className="fajr-sheet-text">أضفها من «الإعداد»، أو استلم ملفات المشرفين.</p>
        </div>
      )}

      <ul className="space-y-2.5">
        {groups.map((g) => {
          const s = standing(campaign, g)
          const won = s.rows.filter((r) => r.status === 'hero').length
          const isOpen = shown === g.id
          return (
            <li key={g.id} className="fm-card">
              <button type="button" onClick={() => setShown(isOpen ? '' : g.id)} aria-expanded={isOpen} className="fm-card-head">
                <span className="min-w-0 flex-1 text-start">
                  <b className="fm-title !text-[17px] block break-words">{g.name}</b>
                  <span className="fm-sub block">{s.rows.length} طفلاً · أيام مسجّلة: {s.held} · أبطال: {won}</span>
                </span>
                <ChevronDown size={18} className={`shrink-0 opacity-70 ${isOpen ? 'rotate-180' : ''}`} />
              </button>
              {isOpen && (
                <ul className="fm-rows">
                  {s.rows.map((r) => (
                    <li key={r.kid.id}>
                      <span className="fm-num !w-8 !h-8 !text-[13px]">{r.kid.n}</span>
                      <span className="min-w-0 flex-1">
                        <b className="block break-words">{r.kid.name}</b>
                        <span className="fm-sub">حضر {r.present} · غاب {r.absent}</span>
                      </span>
                      {STATUS_LABEL[r.status] && <span className={`fm-tag is-${r.status}`}>{STATUS_LABEL[r.status]}</span>}
                    </li>
                  ))}
                  {!s.rows.length && <li className="fm-sub">لا أسماء بعد.</li>}
                </ul>
              )}
            </li>
          )
        })}
      </ul>
    </>
  )
}
