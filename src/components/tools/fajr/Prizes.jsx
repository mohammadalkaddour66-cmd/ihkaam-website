import { useEffect, useState } from 'react'
import { Award, Lock, Share2, Printer, ChevronLeft, Crown } from 'lucide-react'
import { makeOutput } from './draw.js'
import SupervisorLink from './SupervisorLink.jsx'
import { achievementLine, stationDays, stationLabel } from '../../../tools/fajr/core.js'

/* قسم «جوائزي»: الشهادة الحقيقية مصغّرة في الأعلى، ثم أوسمة المحطات، ثم البطاقتان.
   المصغّرات هي الصور نفسها التي تُحمَّل، فيرى الطفل جائزته قبل أن يفتحها. */

const thumbs = new Map() // مصغّرات هذه الجلسة: لا تُرسم مرة ثانية عند الرجوع إلى القسم

function shrink(canvas, w = 520) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = Math.round((canvas.height / canvas.width) * w)
  const ctx = c.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(canvas, 0, 0, c.width, c.height)
  return c.toDataURL('image/jpeg', 0.86)
}

/* الرسم بالتتابع لا معاً: الشهادة أولاً، فلا تثقل الشاشة على الهواتف الضعيفة */
let queue = Promise.resolve()
function useThumb(key, kind, opts, on = true) {
  const [got, setGot] = useState(null)
  useEffect(() => {
    if (!on || thumbs.has(key)) return
    let alive = true
    queue = queue.then(() => (alive ? makeOutput(kind, opts) : null))
      .then((out) => { if (!out) return; thumbs.set(key, shrink(out.canvas)); if (alive) setGot(key) })
      .catch(() => {})
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, on])
  return on ? thumbs.get(key) || (got === key ? thumbs.get(key) : null) : null
}

/* أعمدة الأوسمة بحسب عددها: صفٌّ واحد حتى خمسة، ثم صفّان متوازنان */
const medalColumns = (n) => (n <= 5 ? n : n === 6 ? 3 : n <= 8 ? 4 : 5)

export default function Prizes({ kid, today, onOpen }) {
  const done = kid.done.length
  const certKey = `cert|${kid.id}|${kid.name}|${kid.done.join(',')}|${kid.days}|${today}`
  const cert = useThumb(certKey, 'cert', { kid, today }, done > 0)
  const share = useThumb(`share|${kid.name}`, 'share', { kid })
  const print = useThumb(`print|${kid.id}|${kid.name}|${kid.start}|${kid.days}`, 'print', { kid, filled: false })
  const medals = stationDays(kid.days)
  const won = medals.filter((need) => done >= need).length

  return (
    <div className="fajr-pane">
      <header className="fajr-head">
        <div>
          <h2>جوائزي</h2>
          <p>كل فجر تعلّمه يكتب سطراً في شهادتك.</p>
        </div>
      </header>

      <section className="fajr-panel fajr-trophy" aria-labelledby="fj-cert">
        <div className={`fajr-cert-frame${done ? '' : ' is-locked'}`}>
          {done > 0 && cert && <img src={cert} alt={`شهادة ${kid.name}`} className="fajr-pop" />}
          {done > 0 && !cert && <span className="fajr-shimmer" aria-hidden />}
          {!done && (
            <span className="fajr-lock">
              <span className="fajr-lock-ico"><Lock size={24} /></span>
              <span>تُفتح بعد أول فجر</span>
            </span>
          )}
        </div>
        <h3 id="fj-cert" className="fajr-trophy-title">شهادة البطل</h3>
        <p className="fajr-trophy-sub">{done ? achievementLine(done, kid.days) : 'علّم فجرك الأول فتُكتب شهادتك باسمك.'}</p>
        {done > 0 && (
          <button type="button" onClick={() => onOpen('cert')} className="fajr-key fajr-key-sm">
            <Award size={22} strokeWidth={2.2} /> <span className="fajr-key-title">خذ شهادتك</span>
          </button>
        )}
      </section>

      {/* تحت الشهادة مباشرة: طباعة شهادات مجموعةٍ دفعة واحدة */}
      <SupervisorLink />

      <section className="fajr-panel" aria-labelledby="fj-medals">
        <div className="fajr-sec-head">
          <h3 id="fj-medals">أوسمتك</h3>
          <span>{won} من {medals.length}</span>
        </div>
        <ol className="fajr-medals" style={{ '--cols': medalColumns(medals.length) }}>
          {medals.map((need) => {
            const on = done >= need
            return (
              <li key={need} className={on ? 'is-on' : ''}>
                <span className="fajr-medal" aria-hidden>{need === kid.days ? <Crown size={22} strokeWidth={2.2} /> : need}</span>
                <span className="fajr-medal-label">{stationLabel(need, kid.days)}</span>
                <span className="sr-only">{on ? 'نِلته' : `بعد ${need - done} من الأيام`}</span>
              </li>
            )
          })}
        </ol>
      </section>

      <section aria-label="بطاقات" className="grid grid-cols-2 gap-3">
        {[
          ['share', share, Share2, 'بطاقة مشاركة', 'للحالة والستوري'],
          ['print', print, Printer, 'بطاقة ورقية', 'تُعلَّق ويُعلَّم عليها'],
        ].map(([k, src, I, t, sub]) => (
          <button key={k} type="button" onClick={() => onOpen(k)} className="fajr-panel fajr-tile" aria-label={t}>
            <span className={`fajr-tile-art is-${k}`}>
              {src ? <img src={src} alt="" className="fajr-pop" /> : <span className="fajr-shimmer" />}
            </span>
            <span className="fajr-tile-row">
              <I size={17} className="shrink-0" color="#F1CC7C" />
              <span className="min-w-0 flex-1 text-start">
                <span className="fajr-tile-title">{t}</span>
                <span className="fajr-tile-sub">{sub}</span>
              </span>
              <ChevronLeft size={17} className="shrink-0 opacity-60" />
            </span>
          </button>
        ))}
      </section>
    </div>
  )
}
