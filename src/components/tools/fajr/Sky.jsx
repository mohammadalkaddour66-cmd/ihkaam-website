import { useId } from 'react'
import { starField, MOSQUE_PATH } from './scene.js'

/* سماء التحدي: تبدأ ليلاً، وكل يوم منجز يضيء نجمته ويرفع الشمس خلف المسجد قليلاً.
   total = أيام المدة، done = إزاحات الأيام المنجزة.
   طبقتان: النجوم بمواضع مئوية فتبقى كلها ظاهرة بأي عرض، والأفق (الشمس والمسجد) مثبَّت
   أسفل البطاقة بارتفاع ثابت، فيترك المحتوى تحته مساحة (pb-[132px]). */
export default function Sky({ total, done, children, className = '' }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const lit = new Set(done)
  const p = total ? Math.min(1, lit.size / total) : 0
  const r = total > 120 ? 1.7 : total > 45 ? 2.6 : 4
  return (
    <div className={`relative overflow-hidden rounded-[28px] isolate ${className}`} style={{ background: 'linear-gradient(180deg, #04130F, #0E4A40)' }}>
      <div className="fajr-fade absolute inset-0" aria-hidden
        style={{ background: 'linear-gradient(180deg, rgba(224,181,98,0) 34%, rgba(201,155,78,.55) 76%, rgba(244,213,149,.95))', opacity: 0.18 + p * 0.82 }} />
      <svg className="absolute inset-0 w-full h-full" aria-hidden>
        <defs>
          <radialGradient id={`${id}g`}>
            <stop offset="0" stopColor="#FFF0C8" stopOpacity=".95" />
            <stop offset=".4" stopColor="#F0C878" stopOpacity=".4" />
            <stop offset="1" stopColor="#F0C878" stopOpacity="0" />
          </radialGradient>
        </defs>
        {starField(total).map((s, i) => {
          const on = lit.has(i)
          const y = 4 + s.y * 56
          let x = 4 + s.x * 92
          /* تحت الشريط العلوي تتنحّى النجوم إلى الجانبين، فلا تقطع الاسم والعدّاد */
          if (y > 11 && x > 10 && x < 90) x = x < 50 ? 3 + (x - 10) * 0.18 : 97 - (90 - x) * 0.18
          return (
            <svg key={`${i}${on ? 'on' : ''}`} x={`${x}%`} y={`${y}%`} overflow="visible">
              {on ? (
                <g className="fajr-star">
                  <circle r={r * 2.4} fill={`url(#${id}g)`} opacity=".55" />
                  <rect x={-r * 0.7} y={-r * 0.7} width={r * 1.4} height={r * 1.4} fill="#F7DFA8" />
                  <rect x={-r * 0.7} y={-r * 0.7} width={r * 1.4} height={r * 1.4} fill="#F7DFA8" transform="rotate(45)" />
                </g>
              ) : <circle r={0.9 + s.r * 0.7} fill="#F8F5EC" opacity=".28" />}
            </svg>
          )
        })}
      </svg>
      <svg viewBox="0 90 360 150" preserveAspectRatio="xMidYMax meet" overflow="visible" className="absolute inset-x-0 bottom-0 w-full h-[150px]" aria-hidden>
        <g className="fajr-sun" style={{ transform: `translateY(${(1 - p) * 62}px)` }}>
          <circle cx="180" cy="172" r="92" fill={`url(#${id}g)`} />
          <circle cx="180" cy="172" r="34" fill="#F7DFA8" />
        </g>
        <path d={MOSQUE_PATH} transform="translate(0 150)" fill="#061D18" />
        {/* الأرض تمتد إلى حافتي البطاقة حين تكون أعرض من المسجد */}
        <rect x="-600" y="224" width="1560" height="46" fill="#061D18" />
      </svg>
      <div className="relative">{children}</div>
    </div>
  )
}
