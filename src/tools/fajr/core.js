// منطق «رجال الفجر»: اللوحة، وقفل الأيام، والعدّ، والمحطات، ونص الشهادة. بلا React ولا تخزين.
//
// قاعدة «العدّاد لا السلسلة»: الإنجاز مجموعُ الأيام المعلَّمة من أيام المدة، ولا يُصفّره يومٌ فائت.
// كل يوم يُحفظ بإزاحته عن تاريخ البداية (0 = اليوم الأول).
import { addDays, daysBetween, parseDate } from '../quran/dates.js'

export const LIMITS = { minDays: 1, maxDays: 365, maxKids: 8, nameMax: 20, giftMax: 40 }
export const DURATIONS = [7, 14, 30, 40]
export const DEFAULT_DAYS = 40
export const KID_COLORS = ['#B8863A', '#1F6F52', '#A4553A', '#3D5A80', '#6B4C8A', '#7A5A2E']

export const cleanName = (s) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, LIMITS.nameMax).trim()

/* «هدية البطل»: وعدٌ اختياري من ولي الأمر. تُقصّ بالمحارف لا بوحدات UTF-16، فلا ينشطر رمز */
export const cleanGift = (s) => [...String(s || '').replace(/\s+/g, ' ').trim()].slice(0, LIMITS.giftMax).join('').trim()

export function isDate(s) {
  try { parseDate(s); return true } catch { return false }
}

export const clampDays = (n) => Math.min(LIMITS.maxDays, Math.max(LIMITS.minDays, Math.round(Number(n) || 0)))

/* ستة أرقام ست عشرية: تميّز اللوحة عند دمج رابط احتياطي، ولا تدلّ على أحد */
export function newId(random = Math.random) {
  return Math.floor(random() * 0xffffff).toString(16).padStart(6, '0')
}

const sortedUnique = (list, days) => [...new Set(list)].filter((i) => Number.isInteger(i) && i >= 0 && i < days).sort((a, b) => a - b)

export function createKid({ name, start, days, color = 0, id = newId(), done = [], cheered = [], gift = '', giftOpen = false }) {
  const n = clampDays(days)
  const g = cleanGift(gift)
  return { id, name: cleanName(name), start, days: n, color: color % KID_COLORS.length, done: sortedUnique(done, n), cheered: [...cheered], gift: g, giftOpen: !!(g && giftOpen) }
}

export const endDate = (kid) => addDays(kid.start, kid.days - 1)
export const dayDate = (kid, i) => addDays(kid.start, i)
/* إزاحة «اليوم» داخل اللوحة: سالبة قبل البداية، و≥ days بعد النهاية */
export const todayOffset = (kid, today) => daysBetween(kid.start, today)

/** done منجز · today اليوم ولم يُعلَّم · missed مضى ولم يُعلَّم (يمكن تعليمه) · locked لم يأتِ بعد */
export function cellState(kid, i, today) {
  if (kid.done.includes(i)) return 'done'
  const t = todayOffset(kid, today)
  if (i > t) return 'locked'
  return i === t ? 'today' : 'missed'
}

export const isDone = (kid, i) => kid.done.includes(i)

/* يعلّم اليوم أو يلغيه. الأيام القادمة مقفلة: لا تتغير اللوحة. */
export function setDay(kid, i, on, today) {
  if (!Number.isInteger(i) || i < 0 || i >= kid.days) return kid
  if (on && i > todayOffset(kid, today)) return kid
  if (isDone(kid, i) === on) return kid
  const done = on ? sortedUnique([...kid.done, i], kid.days) : kid.done.filter((d) => d !== i)
  return { ...kid, done }
}

export function stats(kid, today) {
  const t = todayOffset(kid, today)
  return {
    done: kid.done.length,
    total: kid.days,
    offset: t,
    startsIn: t < 0 ? -t : 0,
    ended: t >= kid.days,
    complete: kid.done.length >= kid.days,
    left: Math.max(0, kid.days - Math.max(0, t)),
  }
}

/* عاد بعد انقطاع: أمس غير معلَّم، وله قبل ذلك أيام منجزة */
export function isComeback(kid, i) {
  return i > 0 && !isDone(kid, i - 1) && kid.done.some((d) => d < i - 1)
}

/* ── محطات المدة (أيامها تصاعدياً، وآخرها التمام): تقرؤها الأوسمة والاحتفالات معاً ──
   تبدأ بـ1 و3 و7، ثم تُملأ المسافة إلى التمام. نصف الطريق محطةٌ إن ابتعد عمّا قبله،
   وتتوزّع البقية على جانبيه بحسب طول كلٍّ منهما، مقرَّبةً إلى أسبوعين وثلاثة أو إلى
   مضاعفات 5 (و10 للمدد الطويلة).
   فتخرج: 14 ← 1 3 7 10 14 · 30 ← 1 3 7 15 21 30 · 40 ← 1 3 7 14 20 30 40.
   المدد فوق 60 يوماً تأخذ محطتي 14 و30 قبل التوزيع. */
export function stationDays(T) {
  const base = [1, 3, 7, ...(T > 60 ? [14, 30] : [])].filter((n) => n < T)
  if (T <= 8) return [...base, T]
  const from = base[base.length - 1]
  const count = T > 60 ? (T <= 70 ? 1 : T <= 180 ? 2 : 3) : T <= 10 ? 0 : T <= 17 ? 1 : T <= 35 ? 2 : T <= 48 ? 3 : 4
  const half = Math.ceil(T / 2)
  const unit = T > 120 ? 10 : 5
  const round = (at) => [14, 21].find((w) => Math.abs(w - at) <= 1.5) ?? Math.round(at / unit) * unit
  const spread = (a, b, k) => Array.from({ length: k }, (_, i) => round(a + ((b - a) * (i + 1)) / (k + 1)))
  let points
  if (count && half - from > (T - from) / (count + 1) / 2) {
    const left = Math.round(((count - 1) * (half - from)) / (T - from))
    points = [...spread(from, half, left), half, ...spread(half, T, count - 1 - left)]
  } else points = spread(from, T, count)
  const mid = []
  /* لا محطتين متلاصقتين */
  for (const n of points) if (n >= (mid[mid.length - 1] ?? from) + 2 && n <= T - 2) mid.push(n)
  return [...base, ...mid, T]
}

const isHalf = (n, T) => n > 7 && n === Math.ceil(T / 2)

/* اسم الوسام تحت رقمه */
export function stationLabel(n, T) {
  if (n >= T) return 'التمام'
  if (n === 1) return 'أول فجر'
  if (isHalf(n, T)) return 'نصف الطريق'
  if (n === 7) return 'أسبوع'
  if (n === 14) return 'أسبوعان'
  if (n === 21) return '3 أسابيع'
  return daysLabel(n)
}

function stationCheer(n, T) {
  if (n >= T) return { key: 'complete', share: true, title: 'أتممتَ التحدي!', text: `${daysLabel(T)} كاملة مع الفجر. ثبّتك الله.` }
  if (n === 1) return { key: 'first', title: 'أول فجر', text: 'أضأتَ أول فانوس. أهلاً بك مع رجال الفجر.' }
  if (n === 3) return { key: 'three', title: 'ثلاثة أيام', text: 'بداية قوية. غداً فانوس جديد في سمائك.' }
  if (n === 7) return { key: 'week', share: true, title: 'أسبوع مع الفجر', text: 'سبعة أيام منجزة. أنت تبني عادةً عظيمة.' }
  if (isHalf(n, T)) return { key: 'half', title: 'نصف الطريق', text: 'قطعتَ نصف المدة. أكمل، فما بقي أقل مما مضى.' }
  const name = n === 14 ? 'أسبوعان' : n === 21 ? '3 أسابيع' : daysLabel(n)
  return { key: `d${n}`, title: `${name} مع الفجر`, text: `ما شاء الله، بلغتَ ${daysObject(n)}. واصل، فالتمام يقترب.` }
}

/* المحطة التي بلغها العدّ الآن (أو null). كل محطة تُحتفل مرة واحدة (cheered). */
export function milestoneFor(kid) {
  const n = kid.done.length
  const T = kid.days
  if (n < T && !stationDays(T).includes(n)) return null
  const m = stationCheer(n, T)
  return kid.cheered.includes(m.key) ? null : m
}

/* تعديل الاسم أو البداية أو المدة أو الهدية: الأيام المنجزة تبقى على تواريخها نفسها */
export function editKid(kid, { name = kid.name, start = kid.start, days = kid.days, gift = kid.gift }) {
  const n = clampDays(days)
  const shift = daysBetween(start, kid.start)
  const g = cleanGift(gift)
  /* فتحُ ولي الأمر للهدية قرارٌ على وعدٍ بعينه: يسقط إن تغيّرت الهدية أو المدة أو البداية */
  const giftOpen = !!kid.giftOpen && g === kid.gift && n === kid.days && start === kid.start
  return { ...kid, name: cleanName(name) || kid.name, start, days: n, done: sortedUnique(kid.done.map((d) => d + shift), n), cheered: [], gift: g, giftOpen }
}

/* «هدية البطل»: null إن لم يكتبها ولي الأمر، فلا تظهر بطاقتها.
   تُفتح بإتمام أيام المدة كلها، أو بيد ولي الأمر بعد انتهاء المدة (giftCanOpen). */
export function giftState(kid) {
  if (!kid.gift) return null
  const left = Math.max(0, kid.days - kid.done.length)
  return { name: kid.gift, left, open: left === 0 || !!kid.giftOpen, progress: Math.min(1, kid.done.length / kid.days) }
}

/* هامش السماح: انتهت المدة (أو عُلّم يومها الأخير) وفاته يومٌ أو أكثر، فلولي الأمر أن يفتح
   الهدية. من لم يعلّم يوماً واحداً لا يُعرض له الزر. */
export function giftCanOpen(kid, today) {
  const g = giftState(kid)
  if (!g || g.open || !kid.done.length) return false
  const t = todayOffset(kid, today)
  return t >= kid.days || (t === kid.days - 1 && isDone(kid, t))
}

export const openGift = (kid, today) => (giftCanOpen(kid, today) ? { ...kid, giftOpen: true } : kid)

/* ── تمييز العدد ── */
export function daysLabel(n) {
  if (n === 1) return 'يوم واحد'
  if (n === 2) return 'يومان'
  const m = n % 100
  if (m >= 3 && m <= 10) return `${n} أيام`
  if (m >= 11) return `${n} يوماً`
  return `${n} يوم`
}

/* «بعد يومين» لا «بعد يومان» */
export const afterLabel = (n) => (n === 1 ? 'غداً' : n === 2 ? 'بعد يومين' : `بعد ${daysLabel(n)}`)

/* العدد منصوباً بعد الفعل: «يومين» لا «يومان»، و«يوماً واحداً» لا «يوم واحد» */
const daysObject = (n) => (n === 1 ? 'يوماً واحداً' : n === 2 ? 'يومين' : daysLabel(n))

/* ── نص الشهادة: صادق حرفياً. «أتمّ» لمن علّم أيام المدة كلها فقط. ── */
export function achievementLine(done, total) {
  if (done >= total) {
    const full = total === 1 ? 'كاملاً' : total === 2 ? 'كاملين' : 'كاملة'
    return `أتمّ صلاة الفجر ${daysObject(total)} ${full}`
  }
  return `صلّى الفجر ${daysObject(done)} من أصل ${total}`
}

/* قالب «بطل من رجال الفجر»: تقرؤه صفحة التحدي وأداة الشهادات معاً.
   color كحليّ الفجر: يحلّ محل الأخضر في إطار الشهادة، ويبقى الذهب والورق الفاتح. */
export const FAJR_CERT = {
  color: '#1B2552',
  title: 'بطل من رجال الفجر',
  intro: 'تُمنح هذه الشهادة للبطل',
  body: achievementLine(DEFAULT_DAYS, DEFAULT_DAYS),
  dua: 'بارك الله فيه وثبّته على صلاة الفجر.',
  /* للتوليد الجماعي: لا تدّعي إتماماً لم يتحقق منه أحد */
  bulk: 'شارك في تحدي الفجر وحرص على صلاته',
  /* صيغ الطالبات: لشهادة واحدة وللتوليد الجماعي */
  female: {
    intro: 'تُمنح هذه الشهادة للبطلة',
    body: `أتمّت صلاة الفجر ${DEFAULT_DAYS} يوماً كاملة`,
    dua: 'بارك الله فيها وثبّتها على صلاة الفجر.',
    bulk: 'شاركت في تحدي الفجر وحرصت على صلاتها',
  },
}

/* يفحص لوحة مقروءة من التخزين أو من رابط، ويعيدها سليمة أو null */
export function sanitizeKid(k) {
  if (!k || typeof k !== 'object') return null
  const name = cleanName(k.name)
  if (!name || !/^[0-9a-f]{6}$/.test(k.id) || !isDate(k.start) || !(k.days >= 1)) return null
  return createKid({
    ...k, name,
    color: Number.isInteger(k.color) && k.color >= 0 ? k.color : 0,
    done: Array.isArray(k.done) ? k.done : [],
    cheered: Array.isArray(k.cheered) ? k.cheered.filter((x) => typeof x === 'string') : [],
    gift: typeof k.gift === 'string' ? k.gift : '',
    giftOpen: k.giftOpen === true,
  })
}

/* ── دمج رابط احتياطي مع الموجود ──
   لا يستبدل شيئاً: اللوحة المطابقة (بالمعرّف، أو بالاسم وتاريخ البداية) تُجمع أيامها،
   وإعدادات الجهاز تبقى، وما ليس موجوداً يُضاف لوحةً جديدة. فرابط قديم لا يمحو تقدّماً أحدث. */
export function mergeKids(local, incoming) {
  const kids = [...local]
  const changes = []
  for (const inc of incoming) {
    const at = kids.findIndex((k) => k.id === inc.id || (k.name === inc.name && k.start === inc.start))
    if (at < 0) {
      if (kids.length >= LIMITS.maxKids) continue
      kids.push({ ...inc, color: kids.some((k) => k.color === inc.color) ? kids.length % KID_COLORS.length : inc.color })
      changes.push({ type: 'new', id: inc.id, name: inc.name, done: inc.done.length, total: inc.days })
      continue
    }
    const k = kids[at]
    const shift = daysBetween(k.start, inc.start)
    const done = sortedUnique([...k.done, ...inc.done.map((d) => d + shift)], k.days)
    const added = done.length - k.done.length
    /* هدية الرابط تُضاف حين لا هدية على الجهاز، ولا تحلّ محل هدية موجودة */
    const gift = k.gift || inc.gift || ''
    const gifted = gift !== (k.gift || '')
    const giftOpen = !!(k.giftOpen || (inc.giftOpen && inc.gift === gift))
    const opened = giftOpen && !k.giftOpen
    if (added > 0 || gifted || opened) {
      kids[at] = { ...k, done, gift, giftOpen }
      changes.push({ type: added > 0 ? 'days' : 'gift', id: k.id, name: k.name, added, opened, done: done.length, total: k.days })
    }
  }
  return { kids, changes }
}
