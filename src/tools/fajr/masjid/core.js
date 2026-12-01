// منطق «رجال الفجر للمساجد»: الحملة والمجموعات والأطفال، وحالة كل يوم، وشرط البطل، والدمج.
// بلا React ولا تخزين.
//
// حالة اليوم لكل مجموعة ثلاث: لم يُسجَّل (لا سجلّ، أو s='none') · سُجِّل (s='on' وقائمة الحاضرين،
// وقد تكون فارغة إن أُعلن «لم يحضر أحد») · لم يُعقد تفقّد (s='off'). فيوم نسيه المشرف لا يُحسب
// حضوراً لأحد.
//
// كل ما يُدمج يحمل وقت تعديله (at): الأحدث يغلب، ولا يحذف الدمج شيئاً. والحذف علامة (del)
// حتى لا يعيد ملفٌ قديم ما حُذف. أما الحضور فوقته لكل طفل على حدة (انظر «سجلّ اليوم»).
import { addDays, daysBetween, parseDate } from '../../quran/dates.js'
import { nameKey } from './names.js'

export const LIMITS = { maxGroups: 30, maxKids: 100, poolKids: 500, nameMax: 48, titleMax: 40, groupMax: 30, minDays: 1, maxDays: 120 }
/* سقف ما يُقرأ من ملف أو تخزين، ويشمل المحذوف */
const RAW_MAX = { groups: 200, kids: 2000, days: 400, trail: 20 }
export const DEFAULT_DAYS = 40
/* مجموعة الانتظار (pool): ما استورده المدير قبل أن يفرزه. تسع أكثر من مجموعة، ولا تُعدّ من الثلاثين */
export const NO_GROUP = 'بلا مجموعة'
export const groupCap = (g) => (g.pool ? LIMITS.poolKids : LIMITS.maxKids)
export const DEFAULT_NEED = 35

/* محارف التحكم والاتجاه الخفية: تأتي مع النسخ من واتساب */
// eslint-disable-next-line no-control-regex
const HIDDEN = /[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g
/* يُقصّ بالمحارف لا بوحدات UTF-16، فلا ينشطر رمز */
export const cleanText = (s, max) => [...String(s ?? '').replace(HIDDEN, ' ').replace(/\s+/g, ' ').trim()].slice(0, max).join('').trim()

export const newId = (random = Math.random) => Array.from({ length: 10 }, () => Math.floor(random() * 16).toString(16)).join('')

export function isDate(s) {
  try { parseDate(s); return true } catch { return false }
}

const clampInt = (n, min, max, fallback) => {
  const v = Math.round(Number(n))
  return Number.isFinite(v) && v !== 0 ? Math.min(max, Math.max(min, v)) : fallback
}

function settings({ name, start, days, need }) {
  const d = clampInt(days, LIMITS.minDays, LIMITS.maxDays, DEFAULT_DAYS)
  return { name: cleanText(name, LIMITS.titleMax), start, days: d, need: clampInt(need, 1, d, Math.min(DEFAULT_NEED, d)) }
}

export function createCampaign({ name, start, days = DEFAULT_DAYS, need = DEFAULT_NEED }, now = Date.now(), random) {
  return { v: 1, id: newId(random), ...settings({ name, start, days, need }), groups: [], at: now }
}

export function editCampaign(c, patch, now = Date.now()) {
  const next = settings({ ...c, ...patch })
  if (!next.name) next.name = c.name
  if (!isDate(next.start)) next.start = c.start
  return { ...c, ...next, at: now }
}

/* ── المجموعات والأطفال ── */
export const liveGroups = (c) => c.groups.filter((g) => !g.del)
export const liveKids = (g) => g.kids.filter((k) => !k.del).sort((a, b) => a.n - b.n)
export const findGroup = (c, gid) => c.groups.find((g) => g.id === gid && !g.del) || null
export const regularCount = (groups) => groups.filter((g) => !g.del && !g.pool).length

const patchGroup = (c, gid, fn) => {
  let changed = false
  const groups = c.groups.map((g) => {
    if (g.id !== gid) return g
    const next = fn(g)
    if (next !== g) changed = true
    return next
  })
  return changed ? { ...c, groups } : c
}

export function addGroup(c, { name, supervisor = '' }, now = Date.now(), random) {
  const title = cleanText(name, LIMITS.groupMax)
  if (!title || regularCount(c.groups) >= LIMITS.maxGroups) return { campaign: c, id: null }
  const group = { id: newId(random), name: title, supervisor: cleanText(supervisor, LIMITS.groupMax), next: 1, kids: [], days: {}, at: now }
  return { campaign: { ...c, groups: [...c.groups, group] }, id: group.id }
}

export function editGroup(c, gid, { name, supervisor }, now = Date.now()) {
  return patchGroup(c, gid, (g) => {
    const n = cleanText(name ?? g.name, LIMITS.groupMax) || g.name
    const s = cleanText(supervisor ?? g.supervisor, LIMITS.groupMax)
    return n === g.name && s === g.supervisor ? g : { ...g, name: n, supervisor: s, at: now }
  })
}

export const removeGroup = (c, gid, now = Date.now()) => patchGroup(c, gid, (g) => ({ ...g, del: true, at: now }))

/** مجموعة «بلا مجموعة»، وتُنشأ إن غابت */
export function ensurePool(c, now = Date.now(), random) {
  const found = c.groups.find((g) => g.pool && !g.del)
  if (found) return { campaign: c, id: found.id }
  const pool = { id: newId(random), name: NO_GROUP, supervisor: '', next: 1, kids: [], days: {}, at: now, pool: true }
  return { campaign: { ...c, groups: [...c.groups, pool] }, id: pool.id }
}

/* الأرقام لا يُعاد استعمالها: الرقم الذي حفظه طفل يبقى له */
export function addKids(c, gid, names, now = Date.now(), random) {
  let added = 0
  let over = 0
  const campaign = patchGroup(c, gid, (g) => {
    const kids = [...g.kids]
    let next = g.next
    let live = liveKids(g).length
    for (const raw of names) {
      const name = cleanText(raw, LIMITS.nameMax)
      if (!name) continue
      if (live >= groupCap(g)) { over++; continue }
      kids.push({ id: newId(random), n: next++, name, at: now })
      live++
      added++
    }
    return added ? { ...g, kids, next } : g
  })
  return { campaign, added, over }
}

const patchKid = (c, gid, kid, fn) => patchGroup(c, gid, (g) => {
  let changed = false
  const kids = g.kids.map((k) => {
    if (k.id !== kid) return k
    const next = fn(k)
    if (next !== k) changed = true
    return next
  })
  return changed ? { ...g, kids } : g
})

export const renameKid = (c, gid, kid, name, now = Date.now()) => patchKid(c, gid, kid, (k) => {
  const n = cleanText(name, LIMITS.nameMax)
  return n && n !== k.name ? { ...k, name: n, at: now } : k
})

export const removeKid = (c, gid, kid, now = Date.now()) => patchKid(c, gid, kid, (k) => ({ ...k, del: true, at: now }))

/* نقل أطفال إلى مجموعة أخرى (المدير). صفّ الطفل في المصدر يصير محذوفاً بعلامة نقل (mv)، وفي
   الوجهة صفّ بالمعرّف نفسه يحمل مساره (from: [[مجموعة سابقة، حتى تاريخ]])، فلا يضيع ما سُجّل له.
   since يوم دخوله مجموعته: من نُقل ثانيةً في اليوم نفسه (تصحيح خطأ) لم يقضِ فيها يوماً فلا تدخل
   مساره. today: اليوم المحلي. left: من لم تتّسع له الوجهة وبقي مكانه */
export function moveKids(c, fromId, ids, toId, today, now = Date.now()) {
  const from = findGroup(c, fromId)
  const to = findGroup(c, toId)
  const wanted = new Set(ids)
  const picked = from ? liveKids(from).filter((k) => wanted.has(k.id)) : []
  const going = from && to && fromId !== toId ? picked.slice(0, Math.max(0, groupCap(to) - liveKids(to).length)) : []
  if (!going.length) return { campaign: c, moved: 0, left: picked.length }

  const recorded = Object.values(from.days).some((r) => r.s !== 'none')
  const kids = [...to.kids]
  let next = to.next
  const gone = new Map()
  for (const k of going) {
    const trail = [...(k.from || [])]
    if ((recorded || trail.length) && k.since !== today) trail.push([fromId, today])
    const at = kids.findIndex((x) => x.id === k.id) // عاد إلى مجموعة كان فيها
    const old = kids[at]
    const keep = old && !kids.some((x, i) => i !== at && x.n === old.n)
    const stamp = Math.max(now, (old?.at ?? 0) + 1, (old?.mv ?? 0) + 1)
    const row = { id: k.id, n: keep ? old.n : next++, name: k.name, at: stamp, ma: stamp, since: today, ...(trail.length ? { from: trail.slice(-RAW_MAX.trail) } : {}) }
    if (at < 0) kids.push(row)
    else kids[at] = row
    const left = Math.max(now, k.at + 1)
    gone.set(k.id, { ...k, del: true, at: left, mv: left })
  }
  let campaign = patchGroup(c, toId, (g) => ({ ...g, kids, next }))
  campaign = patchGroup(campaign, fromId, (g) => {
    const rows = g.kids.map((k) => gone.get(k.id) || k)
    /* «بلا مجموعة» تزول متى فُرز آخر من فيها */
    return g.pool && rows.every((k) => k.del) ? { ...g, kids: rows, del: true, at: Math.max(now, g.at + 1) } : { ...g, kids: rows }
  })
  return { campaign, moved: going.length, left: picked.length - going.length }
}

/* ── الأيام ── */
export const endDate = (c) => addDays(c.start, c.days - 1)
export const dayIndex = (c, date) => daysBetween(c.start, date) // 0 = اليوم الأول
export const inRange = (c, date) => { const i = dayIndex(c, date); return i >= 0 && i < c.days }
export const canRecord = (c, date, today) => inRange(c, date) && date <= today
/* اليوم الذي تُفتح عليه الشاشة: اليوم نفسه، أو أول أيام الحملة قبلها وآخرها بعدها */
export const defaultDate = (c, today) => (today < c.start ? c.start : today > endDate(c) ? endDate(c) : today)

export const dayStatus = (g, date) => g.days[date]?.s || 'none'
export const presentSet = (g, date) => new Set(dayStatus(g, date) === 'on' ? g.days[date].p : [])
export const presentCount = (g, date) => { const p = presentSet(g, date); return liveKids(g).filter((k) => p.has(k.id)).length }

/* ── سجلّ اليوم: { s, p, at, t?, x?, off?, oa?, nb?, na? } ──
   p الحاضرون وt وقت علامة كلٍّ منهم بالترتيب نفسه · x من أُلغيت علامته ووقت الإلغاء ·
   off وoa علامة «لم يُعقد» ووقتها · nb وna علامة «لم يحضر أحد» ووقتها · s خلاصتها. الوقت لكل طفل على حدة: فإن تفقّد مشرفان
   المجموعة نفسها جُمعت علاماتهما ولا يمحو أحدهما الآخر، والتصحيح اللاحق لطفلٍ يغلب علامته
   الأقدم وحدها. وسجلٌّ قديم بلا t وقتُ أطفاله هو وقت السجلّ. */
function marksOf(r) {
  const marks = new Map()
  if (!r) return marks
  r.p.forEach((id, i) => marks.set(id, { on: true, at: r.t?.[i] ?? r.at }))
  for (const [id, at] of Object.entries(r.x || {})) if (!marks.has(id)) marks.set(id, { on: false, at })
  return marks
}

const offOf = (r) => (r?.oa !== undefined ? { on: !!r.off, at: r.oa } : r?.s === 'off' ? { on: true, at: r.at } : null)
const nobodyOf = (r) => (r?.na !== undefined ? { on: !!r.nb, at: r.na } : null)

/* حاضرٌ واحد يكفي ليكون اليوم مسجَّلاً، ولو أعلن جهازٌ آخر لم يره أنه لم يُعقد. وبلا حاضر يغلب
   الأحدث من الإعلانين: «لم يُعقد» أو «لم يحضر أحد» */
function makeDay(marks, off, nobody, at) {
  const p = []
  const t = []
  const x = {}
  for (const [id, m] of marks) {
    if (m.on) { p.push(id); t.push(m.at) } else x[id] = m.at
  }
  const empty = !!nobody?.on && !(off?.on && off.at > nobody.at)
  const r = { s: p.length || empty ? 'on' : off?.on ? 'off' : 'none', p, at }
  if (p.length) r.t = t
  if (Object.keys(x).length) r.x = x
  if (off) { r.off = off.on; r.oa = off.at }
  if (nobody) { r.nb = nobody.on; r.na = nobody.at }
  return r
}

/* كل تعديل على الجهاز أحدث مما قبله ولو تأخرت ساعته، فيغلب التصحيح عند الدمج */
const after = (prev, now) => Math.max(now, (prev?.at ?? 0) + 1)
/* يُسقط إعلاناً قائماً بوقتٍ أحدث منه، فلا يعيده ملف أقدم */
const lift = (flag, now) => (flag?.on ? { on: false, at: after(flag, now) } : flag)

const putDay = (g, date, record) => ({ ...g, days: { ...g.days, [date]: record } })

/* يعلّم طفلاً حاضراً أو يلغيه. ويوم لا حاضر فيه يعود «لم يُسجَّل»: ضغطة خاطئة أُلغيت لا تُحسب غياباً للجميع */
export function setPresent(c, gid, kid, date, on, now = Date.now()) {
  return patchGroup(c, gid, (g) => {
    if (dayStatus(g, date) === 'off') return g
    const r = g.days[date]
    const marks = marksOf(r)
    if (!!marks.get(kid)?.on === on) return g
    marks.set(kid, { on, at: after(marks.get(kid), now) })
    /* تعديلٌ على يومٍ فيه إعلان «لم يُعقد» أو «لم يحضر أحد» يُسقطه */
    return putDay(g, date, makeDay(marks, lift(offOf(r), now), lift(nobodyOf(r), now), now))
  })
}

export function markAll(c, gid, date, now = Date.now()) {
  return patchGroup(c, gid, (g) => {
    const kids = liveKids(g)
    if (dayStatus(g, date) === 'off' || !kids.length) return g
    const r = g.days[date]
    const marks = marksOf(r)
    const missing = kids.filter((k) => !marks.get(k.id)?.on)
    if (!missing.length) return g
    for (const k of missing) marks.set(k.id, { on: true, at: after(marks.get(k.id), now) })
    return putDay(g, date, makeDay(marks, lift(offOf(r), now), lift(nobodyOf(r), now), now))
  })
}

/* «لم يحضر أحد»: يومٌ عُقد فيه التفقّد، فيُحسب غياباً على الجميع */
export function setNobody(c, gid, date, on, now = Date.now()) {
  return patchGroup(c, gid, (g) => {
    const r = g.days[date]
    if (!!nobodyOf(r)?.on === on || (on && !liveKids(g).length)) return g
    const marks = marksOf(r)
    if (on) for (const [id, m] of marks) if (m.on) marks.set(id, { on: false, at: after(m, now) })
    return putDay(g, date, makeDay(marks, on ? lift(offOf(r), now) : offOf(r), { on, at: after(nobodyOf(r), now) }, now))
  })
}

/* «لم يُعقد» يلغي علامات هذا الجهاز بوقتها، فلا يعيدها ملف أقدم */
export function setOff(c, gid, date, off, now = Date.now()) {
  return patchGroup(c, gid, (g) => {
    if ((dayStatus(g, date) === 'off') === off) return g
    const r = g.days[date]
    const marks = marksOf(r)
    for (const [id, m] of marks) if (m.on) marks.set(id, { on: false, at: after(m, now) })
    return putDay(g, date, makeDay(marks, { on: off, at: after(offOf(r), now) }, lift(nobodyOf(r), now), now))
  })
}

/* أيام مضت لم تُسجَّل ولم تُعلَّم «لم يُعقد». اليوم الجاري لا يُعدّ منها ما دامت الحملة قائمة */
export function unresolvedDays(c, g, today) {
  if (!liveKids(g).length) return []
  if (g.pool && !Object.values(g.days).some((r) => r.s !== 'none')) return [] // لا يتفقّدها أحد
  const out = []
  const last = today > endDate(c) ? c.days : Math.max(0, Math.min(c.days, dayIndex(c, today)))
  for (let i = 0; i < last; i++) {
    const d = addDays(c.start, i)
    if (dayStatus(g, d) === 'none') out.push(d)
  }
  return out
}

/* ── شرط البطل ──
   المسموح غيابه = المدة − الشرط. ويوم «لم يُعقد» لا يُحسب للطفل ولا عليه، فينقص المطلوب بعدده.
   hero بلغ المطلوب · going ما زال يمكنه · out تجاوز الغياب المسموح */
export function standing(c, g) {
  let off = 0
  let held = 0
  for (const [date, r] of Object.entries(g.days)) {
    if (!inRange(c, date)) continue
    if (r.s === 'off') off++
    else if (r.s === 'on') held++
  }
  const sets = new Map()
  const came = (r, id) => {
    if (r?.s !== 'on') return false
    if (!sets.has(r)) sets.set(r, new Set(r.p))
    return sets.get(r).has(id)
  }
  /* لكل طفل أيامه: حضوره في أي مجموعة مرّ بها يُحسب له، وما لم يحضره يُحكم فيه بسجلّ المجموعة
     التي كان فيها يومها */
  const own = (kid) => {
    const trail = (kid.from || []).map(([gid, until]) => ({ until, days: c.groups.find((x) => x.id === gid)?.days || {} }))
    const books = [g.days, ...trail.map((t) => t.days)]
    const sum = { off: 0, held: 0, present: 0 }
    for (const date of new Set(books.flatMap((d) => Object.keys(d)))) {
      if (!inRange(c, date)) continue
      if (books.some((d) => came(d[date], kid.id))) { sum.held++; sum.present++; continue }
      const status = (trail.find((t) => date < t.until)?.days || g.days)[date]?.s
      if (status === 'off') sum.off++
      else if (status === 'on') sum.held++
    }
    return sum
  }
  const required = Math.max(1, c.need - off)
  const rows = liveKids(g).map((kid) => {
    const k = own(kid)
    const need = Math.max(1, c.need - k.off)
    const open = Math.max(0, c.days - k.off - k.held)
    const status = k.present >= need ? 'hero' : k.present + open >= need ? 'going' : 'out'
    return { kid, present: k.present, absent: k.held - k.present, status }
  })
  return { off, held, required, rows }
}

/* ── قراءة آمنة من تخزين أو ملف: يعيد حملة سليمة أو null ── */
const ID = /^[0-9a-f]{6,16}$/
const stamp = (v) => (Number.isFinite(v) && v >= 0 ? v : 0)

const isId = (x) => typeof x === 'string' && ID.test(x)

function sanitizeKidRow(k) {
  const name = cleanText(k?.name, LIMITS.nameMax)
  if (!name || !ID.test(k.id) || !Number.isInteger(k.n) || k.n < 1) return null
  const trail = (Array.isArray(k.from) ? k.from : []).filter((t) => Array.isArray(t) && isId(t[0]) && isDate(t[1])).slice(-RAW_MAX.trail).map((t) => [t[0], t[1]])
  return {
    id: k.id, n: k.n, name, at: stamp(k.at),
    ...(k.del === true ? { del: true } : {}),
    ...(k.del === true && stamp(k.mv) ? { mv: stamp(k.mv) } : {}),
    ...(stamp(k.ma) ? { ma: stamp(k.ma) } : {}),
    ...(isDate(k.since) ? { since: k.since } : {}),
    ...(trail.length ? { from: trail } : {}),
  }
}

function sanitizeDay(r) {
  const marks = new Map()
  if (r.s === 'on' && Array.isArray(r.p)) {
    r.p.slice(0, RAW_MAX.kids).forEach((id, i) => { if (isId(id) && !marks.has(id)) marks.set(id, { on: true, at: stamp(r.t?.[i] ?? r.at) }) })
  }
  for (const [id, at] of Object.entries(r.x && typeof r.x === 'object' ? r.x : {}).slice(0, RAW_MAX.kids)) {
    if (isId(id) && !marks.has(id)) marks.set(id, { on: false, at: stamp(at) })
  }
  const off = Number.isFinite(r.oa) ? { on: r.off === true, at: stamp(r.oa) } : r.s === 'off' ? { on: true, at: stamp(r.at) } : null
  const nobody = Number.isFinite(r.na) ? { on: r.nb === true, at: stamp(r.na) } : null
  return makeDay(marks, off, nobody, stamp(r.at))
}

function sanitizeGroup(g) {
  const name = cleanText(g?.name, LIMITS.groupMax)
  if (!name || !ID.test(g.id) || !Array.isArray(g.kids)) return null
  const kids = g.kids.slice(0, RAW_MAX.kids).map(sanitizeKidRow).filter(Boolean)
  const days = {}
  for (const [date, r] of Object.entries(g.days || {}).slice(0, RAW_MAX.days)) {
    if (!isDate(date) || !['on', 'off', 'none'].includes(r?.s)) continue
    days[date] = sanitizeDay(r)
  }
  const next = Math.max(Number.isInteger(g.next) ? g.next : 1, ...kids.map((k) => k.n + 1), 1)
  return { id: g.id, name, supervisor: cleanText(g.supervisor, LIMITS.groupMax), next, kids, days, at: stamp(g.at), ...(g.del === true ? { del: true } : {}), ...(g.pool === true ? { pool: true } : {}) }
}

export function sanitizeCampaign(c) {
  if (!c || typeof c !== 'object' || !ID.test(c.id) || !isDate(c.start) || !Array.isArray(c.groups)) return null
  const s = settings(c)
  if (!s.name) return null
  const groups = c.groups.slice(0, RAW_MAX.groups).map(sanitizeGroup).filter(Boolean)
  return { v: 1, id: c.id, ...s, groups, at: stamp(c.at) }
}

/* ── الدمج ── */
/* لليوم الواحد: أحدث علامةٍ لكل طفل، وأحدث علامة «لم يُعقد». وعند تساوي الوقت يغلب الحضور،
   فالنتيجة واحدة مهما كان ترتيب الملفات */
const newer = (b, a) => !a || (!!b && (b.at > a.at || (b.at === a.at && b.on && !a.on)))

function mergeDay(mine, inc) {
  const marks = marksOf(mine)
  for (const [id, m] of marksOf(inc)) if (newer(m, marks.get(id))) marks.set(id, m)
  const a = offOf(mine)
  const b = offOf(inc)
  const n = nobodyOf(mine)
  const m = nobodyOf(inc)
  return makeDay(marks, b && newer(b, a) ? b : a, m && newer(m, n) ? m : n, Math.max(mine.at, inc.at))
}

/* ما يغيّر السجلّ فعلاً، بلا اعتبار للترتيب */
const dayKey = (r) => JSON.stringify([r.s, [...marksOf(r)].map(([id, m]) => `${id}:${m.on ? '+' : '-'}${m.at}`).sort(), offOf(r), nobodyOf(r)])
const dayView = (r) => ({ s: r.s, count: r.p.length })

/* ما حُذف على هذا الجهاز وهو قائم في ملف أقدم من الحذف: الدمج لا يعيده، فيُعرض ليختار المستخدم.
   (ملف أحدث من الحذف يعيده الدمج نفسه.) */
export function deletedInFile(local, incoming) {
  const out = []
  for (const inc of incoming.groups) {
    const g = local.groups.find((x) => x.id === inc.id)
    if (!g) continue
    if (g.del && !g.pool && !inc.del && inc.at <= g.at) out.push({ key: g.id, gid: g.id, name: g.name })
    for (const k of inc.kids) {
      const mine = g.kids.find((x) => x.id === k.id)
      if (mine?.del && !mine.mv && !k.del && k.at <= mine.at) out.push({ key: `${g.id}/${k.id}`, gid: g.id, kid: k.id, name: mine.name, group: g.name })
    }
  }
  return out
}

/* يرفع علامة الحذف عمّا اختير، ومعه مجموعته إن كانت محذوفة. وقت التعديل الجديد يجعل الإعادة
   تنتقل إلى الأجهزة الأخرى. وما سُجّل للمحذوف باقٍ على الجهاز فيعود معه. over: ما منعه الحدّ */
export function restoreDeleted(c, items, now = Date.now()) {
  const revive = (x) => { const next = { ...x, at: now }; delete next.del; return next }
  let campaign = c
  let over = 0
  for (const gid of new Set(items.map((i) => i.gid))) {
    campaign = patchGroup(campaign, gid, (g) => {
      if (!g.del) return g
      if (!g.pool && regularCount(campaign.groups) >= LIMITS.maxGroups) { over++; return g }
      return revive(g)
    })
  }
  for (const { gid, kid } of items.filter((i) => i.kid)) {
    campaign = patchGroup(campaign, gid, (g) => {
      if (g.del || !g.kids.some((k) => k.id === kid && k.del)) return g
      if (liveKids(g).length >= groupCap(g)) { over++; return g }
      return { ...g, kids: g.kids.map((k) => (k.id === kid ? revive(k) : k)) }
    })
  }
  return { campaign, over }
}

/* ملف من حملة أخرى وفيه مجموعات ليست على هذا الجهاز: يُسأل المستخدم قبل ضمّها */
export function isForeign(local, incoming) {
  return incoming.id !== local.id && liveGroups(incoming).some((g) => !local.groups.some((x) => x.id === g.id))
}

function mergeGroup(local, inc, now, summary) {
  const meta = inc.at > local.at ? { name: inc.name, supervisor: inc.supervisor, at: inc.at, del: inc.del } : null
  let changed = false
  let g = local
  if (meta && (meta.name !== g.name || meta.supervisor !== g.supervisor || !!meta.del !== !!g.del)) {
    g = { ...g, name: meta.name, supervisor: meta.supervisor, at: meta.at }
    if (meta.del) { g.del = true; if (!g.pool) summary.removedGroups.push(local.name) } else delete g.del
    changed = true
    if (!meta.del) summary.edits++
  }

  const kids = [...g.kids]
  let next = Math.max(g.next, inc.next)
  const fresh = []
  for (const k of inc.kids) {
    const at = kids.findIndex((x) => x.id === k.id)
    if (at < 0) { fresh.push(k); continue }
    const mine = kids[at]
    if (k.at <= mine.at || (k.name === mine.name && !!k.del === !!mine.del && k.n === mine.n)) continue
    /* من نُقل لا يعيده تعديل اسمه على جهاز لم يعلم بالنقل، ويعيده نقلٌ أحدث إلى هنا */
    if (mine.mv && !k.del && !(k.ma > mine.mv)) continue
    const taken = kids.some((x, i) => i !== at && x.n === k.n)
    kids[at] = { ...k, n: taken ? mine.n : k.n }
    changed = true
    if (k.del && !mine.del) (k.mv ? summary.movedKids : summary.removedKids).push(mine.name)
    else summary.edits++
  }
  for (const k of fresh) {
    if (!k.del && kids.filter((x) => !x.del).length >= groupCap(g)) { summary.over++; continue }
    let row = k
    /* رقمان لطفلين مختلفين (أُضيفا على جهازين): يأخذ الوارد رقماً جديداً */
    if (kids.some((x) => x.n === k.n)) {
      row = { ...k, n: next++, at: now }
      if (!k.del) summary.renumbered.push({ group: g.name, name: k.name, n: row.n })
    }
    kids.push(row)
    next = Math.max(next, row.n + 1)
    changed = true
    if (!k.del) summary.newKids++
  }

  const days = { ...g.days }
  for (const [date, r] of Object.entries(inc.days)) {
    const mine = days[date]
    const merged = mine ? mergeDay(mine, r) : r
    if (mine && dayKey(merged) === dayKey(mine)) continue
    days[date] = merged
    changed = true
    if (!mine || mine.s === 'none') {
      if (merged.s !== 'none') summary.newDays++
      continue
    }
    /* يُعرض باسمه ما أُلغي من تسجيل هذا الجهاز، والإضافة تُعدّ فقط */
    const kept = new Set(merged.p)
    if (merged.s !== mine.s || mine.p.some((id) => !kept.has(id))) summary.replacedDays.push({ group: g.name, date, from: dayView(mine), to: dayView(merged) })
    else if (merged.p.length > mine.p.length) summary.addedDays++
  }
  return changed ? { ...g, kids, days, next } : local
}

export function mergeCampaign(local, incoming, now = Date.now()) {
  const summary = { settings: false, newGroups: [], removedGroups: [], newKids: 0, removedKids: [], movedKids: [], edits: 0, newDays: 0, addedDays: 0, replacedDays: [], renumbered: [], repeated: [], over: 0 }
  let campaign = local
  if (incoming.id === local.id && incoming.at > local.at) {
    const differs = ['name', 'start', 'days', 'need'].some((k) => incoming[k] !== local[k])
    if (differs) {
      campaign = { ...campaign, name: incoming.name, start: incoming.start, days: incoming.days, need: incoming.need, at: incoming.at }
      summary.settings = true
    }
  }
  const groups = [...campaign.groups]
  let touched = false
  for (const inc of incoming.groups) {
    const at = groups.findIndex((g) => g.id === inc.id)
    if (at < 0) {
      if (!inc.del && !inc.pool && regularCount(groups) >= LIMITS.maxGroups) { summary.over++; continue }
      groups.push(inc)
      touched = true
      if (!inc.del) {
        summary.newGroups.push(inc.name)
        summary.newKids += liveKids(inc).length
        summary.newDays += Object.values(inc.days).filter((r) => r.s !== 'none').length
      }
      continue
    }
    const merged = mergeGroup(groups[at], inc, now, summary)
    if (merged !== groups[at]) { groups[at] = merged; touched = true }
  }
  if (touched) campaign = { ...campaign, groups }

  /* اسمان متطابقان في مجموعة بعد الدمج: يُنبَّه إليهما ولا يُحذف أحد */
  if (touched) {
    for (const g of liveGroups(campaign)) {
      const seen = new Set()
      for (const k of liveKids(g)) {
        const key = nameKey(k.name)
        if (seen.has(key)) summary.repeated.push({ group: g.name, name: k.name })
        seen.add(key)
      }
    }
  }
  return { campaign, summary, changed: campaign !== local }
}

/* عدة ملفات معاً: تُدمج واحداً بعد واحد، والملخّص يقارن ما على الجهاز بالنتيجة النهائية، فيومٌ
   جاء في ملفين من المشرف نفسه يُعدّ مرة، ولا يُحسب أحدثهما «حالّاً محلّ تسجيلك» */
export function mergeMany(local, incomings, now = Date.now()) {
  const renumbered = []
  let over = 0
  const campaign = incomings.reduce((c, incoming) => {
    const r = mergeCampaign(c, incoming, now)
    renumbered.push(...r.summary.renumbered)
    over += r.summary.over
    return r.campaign
  }, local)
  const { summary } = mergeCampaign(local, campaign, now)
  const groups = campaign.groups.filter((g) => !local.groups.includes(g)).length
  return { campaign, summary: { ...summary, renumbered, over }, groups, changed: campaign !== local }
}

/* محذوفات هذا الجهاز الموجودة في أي من الملفات، كلٌّ مرة. وما أعاده ملفٌ أحدث بالدمج لا يُعرض */
export function deletedInFiles(local, incomings, merged) {
  const items = new Map(incomings.flatMap((incoming) => deletedInFile(local, incoming)).map((d) => [d.key, d]))
  return [...items.values()].filter((d) => {
    const g = merged.groups.find((x) => x.id === d.gid)
    return d.kid ? g?.kids.some((k) => k.id === d.kid && k.del) : g?.del
  })
}
