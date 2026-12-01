// استيراد أسماء الأطفال من ملف Excel أو CSV. للأسماء وحدها، وبلا تخمين: المستخدم يختار الورقة،
// ثم عمود الاسم (وعموداً ثانياً إن كانت الكنية منفصلة)، ويحدّد أن الصف الأول عناوين.
// منطق خالص بلا React ولا تخزين.
import { readXlsxSheets } from '../../files/xlsx.js'
import { parseDelimited } from '../../files/bulk.js'
import { nameKey, cleanName } from './names.js'
import { LIMITS, liveGroups, liveKids, findGroup, addGroup, addKids, ensurePool, groupCap, NO_GROUP } from './core.js'

const MAX_BYTES = 5_000_000
export const SOLO_GROUP = 'الأطفال'

const text = (cell) => String(cell ?? '').trim()

/** ملف مرفوع ← أوراقه التي فيها شيء [{ name, rows }]. يُحكم عليه بمحتواه لا باسمه. يرمي خطأً برسالة عربية */
export async function readSheets(file) {
  if (file.size > MAX_BYTES) throw new Error('الملف كبير جداً. اترك فيه ورقة الأسماء وحدها ثم أعد المحاولة.')
  const buf = new Uint8Array(await file.arrayBuffer())
  if (buf[0] === 0xd0 && buf[1] === 0xcf) throw new Error('هذه صيغة xls القديمة. احفظ الملف من Excel بصيغة xlsx ثم أعد المحاولة.')
  let sheets
  if (buf[0] === 0x50 && buf[1] === 0x4b) {
    try {
      sheets = await readXlsxSheets(buf)
    } catch (e) {
      if (/[؀-ۿ]/.test(e?.message || '')) throw e
      throw new Error('تعذّرت قراءة ملف Excel. احفظه بصيغة CSV ثم أعد المحاولة.', { cause: e })
    }
  } else {
    let raw = new TextDecoder('utf-8').decode(buf)
    if (raw.includes('�')) {
      try { raw = new TextDecoder('windows-1256').decode(buf) } catch { /* يبقى كما هو */ }
    }
    if (raw.startsWith('IHKAAM-FAJR-MASJID')) throw new Error('هذا ملف من الأداة نفسها لا كشف أسماء. استلمه بزر استلام الملفات.')
    sheets = [{ name: '', rows: parseDelimited(raw) }]
  }
  const filled = sheets
    .map((s) => ({ name: s.name, rows: s.rows.filter((r) => r.some((c) => text(c))) }))
    .filter((s) => s.rows.length)
  if (!filled.length) throw new Error('الملف فارغ: لم أجد فيه أسماء.')
  return filled
}

/** الأعمدة التي فيها شيء، بترتيبها: [{ at, first, second }] للعرض على الأزرار */
export function columnsOf(rows) {
  const width = rows.reduce((n, r) => Math.max(n, r.length), 0)
  const out = []
  for (let at = 0; at < width; at++) {
    const cells = []
    for (const r of rows) {
      if (text(r[at])) cells.push(text(r[at]))
      if (cells.length === 2) break
    }
    if (cells.length) out.push({ at, first: text(rows[0][at]), second: text(rows[1]?.[at]) || cells[0] })
  }
  return out
}

/** الأسماء كما ستُحفظ: خلايا الأعمدة المختارة بترتيب اختيارها */
export function namesFrom(rows, picked, header) {
  if (!picked.length) return []
  return rows.slice(header ? 1 : 0)
    .map((r) => cleanName(picked.map((at) => text(r[at])).filter(Boolean).join(' '), LIMITS.nameMax))
    .filter(Boolean)
}

/** الجدد وحدهم: يُتجاهل المكرر في القائمة، ومن هو في أي مجموعة من الحملة */
export function freshNames(campaign, names) {
  const seen = new Set(liveGroups(campaign).flatMap((g) => liveKids(g).map((k) => nameKey(k.name))))
  const fresh = names.filter((name) => {
    const key = nameKey(name)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  return { fresh, dupes: names.length - fresh.length }
}

/** يضيف الأسماء: لمن يتفقّد وحده (solo) إلى مجموعته الحالية، ولغيره إلى «بلا مجموعة».
    ← { campaign, gid, title, added, dupes, over } */
export function importNames(campaign, names, { solo = false, current = '' } = {}, now = Date.now(), random) {
  const { fresh, dupes } = freshNames(campaign, names)
  const mine = solo ? findGroup(campaign, current) || liveGroups(campaign)[0] : liveGroups(campaign).find((g) => g.pool)
  const title = mine?.name || (solo ? SOLO_GROUP : NO_GROUP)
  if (!fresh.length) return { campaign, gid: mine?.id || null, title, added: 0, dupes, over: 0 }
  let target = { campaign, id: mine?.id }
  if (!target.id) target = solo ? addGroup(campaign, { name: SOLO_GROUP }, now, random) : ensurePool(campaign, now, random)
  const done = addKids(target.campaign, target.id, fresh, now, random)
  return { campaign: done.campaign, gid: target.id, title, added: done.added, dupes, over: done.over }
}

/** ما بقي من سعة الوجهة، للتنبيه قبل الإضافة */
export function roomFor(campaign, { solo = false, current = '' } = {}) {
  const g = solo ? findGroup(campaign, current) || liveGroups(campaign)[0] : liveGroups(campaign).find((x) => x.pool)
  if (g) return Math.max(0, groupCap(g) - liveKids(g).length)
  return solo ? LIMITS.maxKids : LIMITS.poolKids
}
