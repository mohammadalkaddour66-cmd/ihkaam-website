import { starField } from './scene.js'
import { Lantern, LanternDefs } from './Lantern.jsx'
import { cellState, todayOffset } from '../../../tools/fajr/core.js'

/* عالم «رجال الفجر»: سماء تتدرّج من الليل إلى الفجر مع الإنجاز (p من 0 إلى 1)، ومسجد
   في الأفق نوافذه مضاءة، وفوانيس أسبوع الطفل معلّقة على حبل: كل فجر منجز يضيء فانوسه. */

const ORD = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع', 'العاشر']
const weekName = (w) => `الأسبوع ${ORD[w] || w + 1}`

/* طبقات السماء خلف كل شيء: الليل، ثم الفجر بشفافية تتبع الإنجاز، ثم النجوم والهلال */
export function SkyLayers({ p }) {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden>
      <div className="absolute inset-0 fajr-night" />
      <div className="absolute inset-0 fajr-dawn fajr-fade" style={{ opacity: 0.14 + p * 0.86 }} />
      <div className="absolute inset-0 fajr-fade" style={{ opacity: 1 - p * 0.75 }}>
        {starField(30).map((s, i) => (
          <i key={i} className={`fajr-dot${i % 4 === 0 ? ' fajr-twinkle' : ''}`}
            style={{ left: `${3 + s.x * 94}%`, top: `${2 + s.y * 50}%`, width: 1.2 + s.r * 1.6, height: 1.2 + s.r * 1.6, opacity: 0.3 + s.r * 0.6, animationDelay: `${(i % 7) * 0.6}s` }} />
        ))}
        <svg className="absolute fajr-moon" style={{ top: 66, left: 22, filter: 'drop-shadow(0 0 8px rgba(246,227,180,.45))' }} width="34" height="34" viewBox="0 0 34 34">
          <path d="M20 4.5A12.5 12.5 0 1 0 29.5 22 10 10 0 1 1 20 4.5Z" fill="#F6E3B4" />
        </svg>
      </div>
    </div>
  )
}

const MINARET = (cx) => [
  `M${cx - 6} 114V54H${cx - 9}V50H${cx - 4.5}V31H${cx - 6.5}V28H${cx - 3.2}V18H${cx - 4.5}L${cx} 3L${cx + 4.5} 18H${cx + 3.2}V28H${cx + 6.5}V31H${cx + 4.5}V50H${cx + 9}V54H${cx + 6}V114Z`,
]
const FAR_DOMES = [[18, 106, 9], [62, 102, 11], [128, 108, 8], [262, 108, 8], [330, 102, 12], [372, 106, 9]]
const FAR_MINARETS = [[40, 80], [300, 76], [356, 86]]
/* الأفق البعيد يتكرّر يميناً ويساراً فيملأ الشاشات العريضة (اللوح واللابتوب) */
const SHIFTS = [-1170, -780, -390, 0, 390, 780, 1170]
const arch = (x, top, w, bottom) => `M${x} ${bottom}V${top + w / 2}A${w / 2} ${w / 2} 0 0 1 ${x + w} ${top + w / 2}V${bottom}Z`

/* المسجد على 390×130: أفق بعيد من قباب ومآذن، ثم مسجد بقبة كبرى وقبتين ومئذنتين وأروقة.
   الأرض أسفله بلون لوح الفعل نفسه فيتصل المشهد بما تحته. */
export function Mosque({ p }) {
  const windows = [
    ...Array.from({ length: 9 }, (_, i) => arch(83 + i * 26.5, 96, 12, 110)),
    ...[163, 179, 211, 227].map((c) => arch(c - 3, 73, 6, 84)),
    arch(191.5, 70, 7, 84),
    ...[48, 342].flatMap((c) => [`M${c - 1.3} 70h2.6v8h-2.6Z`, `M${c - 1} 37h2v6h-2Z`]),
  ]
  return (
    <svg viewBox="26 0 338 130" preserveAspectRatio="xMidYMax meet" overflow="visible" className="fajr-mosque block w-full" aria-hidden>
      <defs>
        <radialGradient id="fj-sun" cx="50%" cy="100%" r="50%">
          <stop offset="0" stopColor="#FFE6A8" stopOpacity=".95" />
          <stop offset=".35" stopColor="#F3B866" stopOpacity=".45" />
          <stop offset="1" stopColor="#F3B866" stopOpacity="0" />
        </radialGradient>
        <clipPath id="fj-sky"><rect x="-1600" y="-400" width="3590" height="514" /></clipPath>
        <filter id="fj-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.4" /></filter>
      </defs>
      <g clipPath="url(#fj-sky)"><ellipse className="fajr-sun" cx="195" cy="124" rx="230" ry="110" fill="url(#fj-sun)"
        style={{ transform: `translateY(${(1 - p) * 40}px)`, opacity: 0.25 + p * 0.75 }} /></g>
      <g fill="#111A36">
        {SHIFTS.flatMap((o) => FAR_DOMES.map(([c, y, r]) => [c + o, y, r])).map(([cx, y, r]) => <path key={cx} d={`M${cx - r} ${y}A${r} ${r * 1.1} 0 0 1 ${cx + r} ${y}V130H${cx - r}Z`} />)}
        {SHIFTS.flatMap((o) => FAR_MINARETS.map(([c, t]) => [c + o, t])).map(([cx, top]) => <path key={cx} d={`M${cx - 2.6} 130V${top + 8}L${cx} ${top}L${cx + 2.6} ${top + 8}V130Z`} />)}
        <rect x="-1600" y="110" width="3590" height="20" />
      </g>
      <g fill="#050811">
        <rect x="-1600" y="114" width="3590" height="30" />
        <rect x="30" y="110" width="330" height="6" rx="1" />
        <rect x="64" y="90" width="262" height="22" />
        <path d="M86 90V84H134V90ZM256 90V84H304V90Z" />
        <path d="M88 86C88 71 98 64 110 62C122 64 132 71 132 86ZM258 86C258 71 268 64 280 62C292 64 302 71 302 86Z" />
        <path d="M109.3 63V52h1.4v11ZM279.3 63V52h1.4v11Z" />
        <circle cx="110" cy="51" r="1.7" /><circle cx="280" cy="51" r="1.7" />
        <rect x="150" y="68" width="90" height="24" />
        <rect x="143" y="66" width="104" height="5" rx="1.5" />
        <path d="M146 67C144 41 168 27 195 23C222 27 246 41 244 67Z" />
        <path d="M194 24V9h2v15Z" />
        <path d="M196.6 1.2A4.2 4.2 0 1 0 196.6 9.6A3.2 3.2 0 1 1 196.6 1.2Z" />
        {[48, 342].map((c) => <path key={c} d={MINARET(c)} />)}
      </g>
      <g fill="#F6C46A">
        <g filter="url(#fj-blur)" opacity=".85">{windows.map((d) => <path key={d} d={d} />)}<path d={arch(185, 112, 20, 130)} /></g>
        <g opacity=".92">{windows.map((d) => <path key={d} d={d} />)}</g>
        <path d={arch(185, 112, 20, 130)} fill="#FFD98C" />
      </g>
    </svg>
  )
}

/* فوانيس الأسبوع الذي فيه «اليوم» (أو الأول قبل البداية، أو الأخير بعد النهاية) */
export function WeekLanterns({ kid, today }) {
  const t = todayOffset(kid, today)
  const weeks = Math.ceil(kid.days / 7)
  const w = Math.min(weeks - 1, Math.max(0, Math.floor(t / 7)))
  const first = w * 7
  const n = Math.min(7, kid.days - first)
  const W = 330
  const step = W / 7
  const start = (W - n * step) / 2
  const ropeY = (x) => { const k = (x + 10) / (W + 20); return (1 - k) ** 2 * 4 + 2 * (1 - k) * k * 36 + k ** 2 * 4 }
  const days = Array.from({ length: n }, (_, j) => first + j)
  const lit = days.filter((i) => cellState(kid, i, today) === 'done').length
  return (
    <figure className="fajr-week">
      <figcaption className="fajr-eyebrow text-center">{weekName(w)}</figcaption>
      {/* overflow ظاهر: ضوء اليوم لا يُقصّ عند طرف الحبل */}
      <svg viewBox={`0 0 ${W} 100`} overflow="visible" className="block w-full overflow-visible" role="img" aria-label={`${weekName(w)}: ${lit} من ${n} فوانيس مضاءة`}>
        <LanternDefs />
        <path d={`M-10 4Q${W / 2} 36 ${W + 10} 4`} fill="none" stroke="rgba(236,200,130,.38)" strokeWidth="1.1" />
        {days.map((i, j) => {
          const x = W - (start + (j + 0.5) * step)
          const top = ropeY(x)
          const drop = j % 2 ? 14 : 7
          return (
            <g key={i}>
              <path d={`M${x} ${top}V${top + drop}`} stroke="rgba(236,200,130,.45)" strokeWidth="1" />
              {/* فانوس اليوم أكبر قليلاً من إخوته. المفتاح يتبع الحالة، فيومض لحظة إضاءته */}
              <g key={`${i}${cellState(kid, i, today)}`} transform={`translate(${x} ${top + drop}) scale(${i === t ? 1.14 : 1})`}>
                <Lantern n={i + 1} st={cellState(kid, i, today)} now={i === t} />
              </g>
            </g>
          )
        })}
      </svg>
    </figure>
  )
}
