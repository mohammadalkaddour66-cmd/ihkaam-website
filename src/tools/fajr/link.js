// الرابط الشخصي الاحتياطي: بيانات اللوحات داخل جزء # من الرابط، وهو جزءٌ لا يرسله المتصفح
// إلى الخادم. هذا ترميزٌ مضغوط لا تشفير: من يملك الرابط يقرأ ما فيه، فلا تُكتب في الواجهة
// كلمة «مشفّر».
//
// البنية (بايتات ثم base64url): النسخة، عدد اللوحات، ثم لكل لوحة:
//   المعرّف (3) · اللون (1) · البداية بالأيام من 2020-01-01 (2) · المدة (2) ·
//   خريطة الأيام المنجزة (⌈المدة/8⌉) · طول الاسم (1) · الاسم UTF-8
//   من النسخة 2: طول الهدية (1) · الهدية UTF-8 (0 = بلا هدية)
//   من النسخة 3: فتحها ولي الأمر (1)
// تُكتب أدنى نسخة تكفي: فرابطٌ بلا هدية مطابقٌ للقديم، والقديم يُقرأ كما هو.
// وفي الآخر بايتان للتحقق، فالرابط المقطوع يُرفض ولا يُقرأ ناقصاً.
import { addDays, daysBetween } from '../quran/dates.js'
import { sanitizeKid, LIMITS } from './core.js'
export { extractPayload } from './payload.js'

const VERSION = 1
const WITH_GIFT = 2
const WITH_OPENED = 3
const EPOCH = '2020-01-01'

function checksum(bytes) {
  let h = 0x811c
  for (const b of bytes) h = (Math.imul(h ^ b, 0x0193) + 1) & 0xffff
  return h
}

export function encodeKids(kids) {
  const list = kids.slice(0, LIMITS.maxKids)
  const version = list.some((k) => k.giftOpen) ? WITH_OPENED : list.some((k) => k.gift) ? WITH_GIFT : VERSION
  const out = [version, list.length]
  for (const k of list) {
    const id = parseInt(k.id, 16)
    const start = Math.max(0, daysBetween(EPOCH, k.start))
    out.push((id >> 16) & 255, (id >> 8) & 255, id & 255, k.color, (start >> 8) & 255, start & 255, (k.days >> 8) & 255, k.days & 255)
    const mask = new Array(Math.ceil(k.days / 8)).fill(0)
    for (const d of k.done) mask[d >> 3] |= 1 << (d & 7)
    const name = new TextEncoder().encode(k.name)
    out.push(...mask, name.length, ...name)
    if (version >= WITH_GIFT) {
      const gift = new TextEncoder().encode(k.gift || '')
      out.push(gift.length, ...gift)
    }
    if (version >= WITH_OPENED) out.push(k.giftOpen ? 1 : 0)
  }
  const sum = checksum(out)
  out.push((sum >> 8) & 255, sum & 255)
  return btoa(String.fromCharCode(...out)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** يعيد قائمة اللوحات، أو null إن كان النص تالفاً أو مقطوعاً */
export function decodeKids(payload) {
  try {
    const bin = atob(String(payload).replace(/-/g, '+').replace(/_/g, '/'))
    const all = Uint8Array.from(bin, (c) => c.charCodeAt(0))
    if (all.length < 4) return null
    const body = all.subarray(0, all.length - 2)
    if (checksum(body) !== ((all[all.length - 2] << 8) | all[all.length - 1])) return null
    let p = 0
    const next = () => {
      if (p >= body.length) throw new Error('short')
      return body[p++]
    }
    const version = next()
    if (version < VERSION || version > WITH_OPENED) return null
    const text = () => new TextDecoder().decode(Uint8Array.from({ length: next() }, next))
    const count = next()
    const kids = []
    for (let i = 0; i < count; i++) {
      const id = ((next() << 16) | (next() << 8) | next()).toString(16).padStart(6, '0')
      const color = next()
      const start = addDays(EPOCH, (next() << 8) | next())
      const days = (next() << 8) | next()
      if (days < 1 || days > LIMITS.maxDays) return null
      const mask = Array.from({ length: Math.ceil(days / 8) }, next)
      const done = []
      for (let d = 0; d < days; d++) if (mask[d >> 3] & (1 << (d & 7))) done.push(d)
      const name = text()
      const gift = version >= WITH_GIFT ? text() : ''
      const giftOpen = version >= WITH_OPENED && next() === 1
      const kid = sanitizeKid({ id, color, start, days, done, name, gift, giftOpen })
      if (!kid) return null
      kids.push(kid)
    }
    return p === body.length && kids.length ? kids : null
  } catch {
    return null
  }
}

export const buildLink = (origin, kids) => `${origin}/fajr#p=${encodeKids(kids)}`
