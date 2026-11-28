/* فانوس «رجال الفجر»، يشترك فيه تبويبا «اليوم» و«الأيام»: حلقة، وقبّة بصلية، وجسم
   مضلّع بنافذة محرابية فيها رقم اليوم، وقاعدة بدلّاية. الرسم على (0,0) عند أعلى الحلقة،
   وعرضه 27 وطوله 54. الحالات: done مضاء · today اليوم · missed فات ويُعلَّم · locked لم يأتِ. */

const CAP = 'M0 5.6C1 8.8 2.6 9.5 5 10.6C8.3 12 10.2 13.6 10.8 15.6H-10.8C-10.2 13.6-8.3 12-5 10.6C-2.6 9.5-1 8.8 0 5.6Z'
const BODY = 'M-9.6 18H9.6L13.5 26L9.4 43.6H-9.4L-13.5 26Z'
const PANE = 'M-8 41.6V28.6C-8 24.8-3.6 23 0 19.8C3.6 23 8 24.8 8 28.6V41.6Z'
const BASE = 'M-10.6 43.4H10.6L7.4 47.4H-7.4Z'
const DROP = 'M-4 47.4H4C3.2 50 1 50.6 0 53.6C-1 50.6-3.2 50-4 47.4Z'

const LOOK = {
  done: { metal: 'url(#fj-metal)', edge: '#E9BC66', body: 'url(#fj-body)', pane: 'url(#fj-glass)', num: '#3A2706' },
  today: { metal: 'url(#fj-metal)', edge: '#FBE3A6', body: 'rgba(246,200,104,.3)', pane: 'url(#fj-flame)', num: '#2A1A04' },
  missed: { metal: 'rgba(233,196,124,.62)', edge: 'rgba(233,196,124,.68)', body: 'rgba(251,243,224,.05)', pane: 'rgba(251,243,224,.09)', num: 'rgba(251,243,224,.82)' },
  locked: { metal: 'rgba(214,190,150,.24)', edge: 'rgba(214,190,150,.28)', body: 'rgba(251,243,224,.025)', pane: 'rgba(251,243,224,.035)', num: 'rgba(251,243,224,.38)' },
}

/* تلاشٍ على منحنى جرسيّ: لا حدّ له يُرى، فيبدو ضوءاً لا دائرة */
const BELL = [[0, 1], [0.1, 0.95], [0.2, 0.82], [0.3, 0.64], [0.4, 0.46], [0.5, 0.3], [0.6, 0.18], [0.7, 0.095], [0.8, 0.045], [0.9, 0.015], [1, 0]]

/* التدرّجات والمرشّح: تُرسم مرة في الصفحة، داخل أي svg ظاهر */
export function LanternDefs() {
  return (
    <defs>
      <radialGradient id="fj-glow">
        {BELL.map(([at, a]) => <stop key={at} offset={at} stopColor={at < 0.35 ? '#FFDF94' : '#F6B04C'} stopOpacity={a} />)}
      </radialGradient>
      <radialGradient id="fj-glass" cx="50%" cy="62%" r="66%">
        <stop offset="0" stopColor="#FFFBEA" />
        <stop offset=".5" stopColor="#FFE29A" />
        <stop offset="1" stopColor="#F2AE45" />
      </radialGradient>
      <radialGradient id="fj-flame" cx="50%" cy="64%" r="64%">
        <stop offset="0" stopColor="#FFF4CF" />
        <stop offset=".55" stopColor="#F8CB6C" />
        <stop offset="1" stopColor="#D99636" />
      </radialGradient>
      <linearGradient id="fj-body" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#C98A30" />
        <stop offset=".5" stopColor="#E7A845" />
        <stop offset="1" stopColor="#B4731F" />
      </linearGradient>
      <linearGradient id="fj-metal" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stopColor="#A9772A" />
        <stop offset=".35" stopColor="#FBE3A6" />
        <stop offset=".6" stopColor="#E3B258" />
        <stop offset="1" stopColor="#9A6A22" />
      </linearGradient>
      <filter id="fj-soft" x="-200%" y="-120%" width="500%" height="340%"><feGaussianBlur stdDeviation="6" /></filter>
    </defs>
  )
}

/* now: فانوس اليوم في تبويب «اليوم»، ينبعث منه ضوء دافئ: أخفت قبل التعليم، وكامل بعده.
   n فارغ: أيقونة صغيرة بلا رقم. */
export function Lantern({ n, st, now = false }) {
  const l = LOOK[st]
  const lit = st === 'done'
  return (
    <g>
      {now && (
        <g className="fajr-breathe" opacity={lit ? 1 : 0.8}>
          <ellipse cx="0" cy="31" rx="62" ry="70" fill="url(#fj-glow)" fillOpacity=".62" />
          <path d={BODY} fill="#FFC966" stroke="#FFC966" strokeWidth="7" strokeLinejoin="round" filter="url(#fj-soft)" />
        </g>
      )}
      {!now && lit && <ellipse className="fajr-lit" cx="0" cy="32" rx="27" ry="36" fill="url(#fj-glow)" fillOpacity=".5" />}
      {!now && st === 'today' && <ellipse className="fajr-breathe" cx="0" cy="32" rx="30" ry="40" fill="url(#fj-glow)" fillOpacity=".7" />}
      <circle cx="0" cy="3.2" r="2.5" fill="none" stroke={l.edge} strokeWidth="1.3" />
      <path d={CAP} fill={l.metal} />
      <path d={BODY} fill={l.body} stroke={l.edge} strokeWidth="1.2" strokeLinejoin="round" />
      <path className={lit ? 'fajr-lit' : undefined} d={PANE} fill={l.pane} stroke={l.edge} strokeWidth=".8" strokeLinejoin="round" />
      <rect x="-11.2" y="15.2" width="22.4" height="3.1" rx="1.4" fill={l.metal} />
      <path d={BASE} fill={l.metal} />
      <path d={DROP} fill={l.metal} />
      {n !== undefined && (
        <text x="0" y="36.8" textAnchor="middle" fontSize={n > 99 ? 8.4 : 11.4} fontWeight="900" fill={l.num} style={{ fontFamily: 'inherit', fontVariantNumeric: 'tabular-nums' }}>{n}</text>
      )}
    </g>
  )
}
