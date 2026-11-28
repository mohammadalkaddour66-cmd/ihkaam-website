import { Lock, LockOpen, Gift } from 'lucide-react'
import { giftState, giftCanOpen, daysLabel } from '../../../tools/fajr/core.js'

/* «هدية البطل»: وعدٌ بين ولي الأمر وطفله. لا شيء يظهر إن تُرك الحقل فارغاً. */

/* بطاقة «اليوم»: مقفلة بقفل ذهبي وتقدّمٍ نحوها، وتنفتح بإتمام المدة كلها. وإن انتهت المدة
   وفاته يوم، ظهر لولي الأمر زر فتحها */
export function GiftCard({ kid, today, onOpen }) {
  const g = giftState(kid)
  if (!g) return null
  const canOpen = giftCanOpen(kid, today)
  const Icon = g.open ? LockOpen : Lock
  const line = g.open ? 'مبارك! استحققت هديتك:' : canOpen ? `أنجزت ${kid.done.length} من ${kid.days}` : `باقي ${daysLabel(g.left)} لتفتح هديتك:`
  return (
    <div className={`fajr-gift${g.open ? ' is-open' : ''}${canOpen ? ' is-due' : ''}`}>
      <span className="fajr-gift-lock" aria-hidden><Icon size={21} strokeWidth={2.5} /></span>
      <div className="min-w-0 flex-1">
        <p className="fajr-gift-line">{line}</p>
        <p className="fajr-gift-name">{g.name}</p>
        {!g.open && <span className="fajr-gift-bar" aria-hidden><i style={{ width: `${g.progress * 100}%` }} /></span>}
      </div>
      {g.open && <Gift size={26} strokeWidth={2.2} className="shrink-0" aria-hidden />}
      {canOpen && (
        <button type="button" onClick={onOpen} className="fajr-gift-open">
          <small>لولي الأمر</small>
          افتح الهدية للبطل
        </button>
      )}
    </div>
  )
}

const SPARKS = Array.from({ length: 14 }, (_, i) => ({ angle: (i * 360) / 14, far: i % 2 ? 60 : 74, wait: (i % 5) * 0.05 }))

/* احتفال فتح القفل في نافذة التمام: القفل يهتز ثم ينفتح، وشرر ذهبي حوله */
export function GiftReveal({ name }) {
  return (
    <div className="fajr-reveal">
      <span className="fajr-reveal-art" aria-hidden>
        {SPARKS.map((s) => <i key={s.angle} style={{ '--a': `${s.angle}deg`, '--far': `${s.far}px`, animationDelay: `${0.55 + s.wait}s` }} />)}
        <span className="fajr-reveal-seal">
          <Lock size={40} strokeWidth={2.3} className="fajr-reveal-closed" />
          <LockOpen size={40} strokeWidth={2.3} className="fajr-reveal-open" />
        </span>
      </span>
      <p className="fajr-reveal-line">مبارك! استحققت هديتك:</p>
      <p className="fajr-reveal-name">{name}</p>
    </div>
  )
}
