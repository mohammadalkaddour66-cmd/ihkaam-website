// نقل الملف برابط بدل ملف: نص الملف نفسه (encodeFile) يُضغط ويوضع في جزء # من الرابط، وهو جزءٌ لا
// يرسله المتصفح إلى الخادم. يضغطه المشرف في واتساب فتفتح الأداة وتعرض المجموعة، بلا «تنزيلات»
// ولا منتقي ملفات (ملف .txt الصغير يُحفظ تلقائياً في مجلد واتساب الخاص ولا يجده المشرف).
// الصيغة: #g=<z|r><base64url>. z: مضغوط gzip، وr: خام لمتصفح بلا ضغط. والتحقق ببصمة الملف نفسها.
import { decodeFile } from './file.js'

const KEY = '#g='
/* محارف خفية تأتي مع النسخ من واتساب (اتجاه، فراغ صفري، فاصلة اختيارية): لا يحويها الكود أبداً */
// eslint-disable-next-line no-misleading-character-class
const HIDDEN = /[\u00ad\u034f\u061c\u180e\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u206f\ufeff]/g
const MAX_PIECES = 400
const OLD_BROWSER = 'هذا المتصفح قديم ولا يفتح الرابط. حدّثه، أو اطلب ملفاً بدل الرابط.'
export const brokenLink = (length) => `الرابط وصل ناقصاً أو تغيّر في الطريق (وصل من رمزه ${length} حرفاً). انسخ رسالته وحدها كاملة وأعد لصقها، وإن بقي كذلك فاطلب ملفاً بدل الرابط.`

const toB64 = (bytes) => {
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
const fromB64 = (s) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}

async function pipe(bytes, stream) {
  const out = new Blob([bytes]).stream().pipeThrough(stream)
  return new Uint8Array(await new Response(out).arrayBuffer())
}

/** نص الملف → جزء الرابط (يبدأ بـ #g=) */
export async function encodeHash(text) {
  const bytes = new TextEncoder().encode(text)
  if (typeof CompressionStream === 'function') return `${KEY}z${toB64(await pipe(bytes, new CompressionStream('gzip')))}`
  return `${KEY}r${toB64(bytes)}`
}

/** جزء الرابط (location.hash) → نص الملف، أو null إن لم يكن رابط مجموعة. يرمي إن كان تالفاً */
export async function decodeHash(hash) {
  if (!hash || !hash.startsWith(KEY)) return null
  const body = hash.slice(KEY.length)
  const kind = body[0]
  if (kind !== 'z' && kind !== 'r') throw new Error('bad')
  const bytes = fromB64(body.slice(1))
  if (kind === 'r') return new TextDecoder().decode(bytes)
  if (typeof DecompressionStream !== 'function') throw new Error('nodecompress')
  return new TextDecoder().decode(await pipe(bytes, new DecompressionStream('gzip')))
}

const unescapeRuns = (s) => s.replace(/(?:%[0-9a-f]{2})+/gi, (run) => { try { return decodeURIComponent(run) } catch { return run } })

/* كل «#g=» رابط. رمزه ما بعده من حروف الترميز، ولو فرّقته مسافات أو أسطر. ورابطٌ لازقٌ بتاليه
   يُفصل عند «https://» التالية، فلا تدخل حروفها في رمز ما قبلها */
function splitLinks(input) {
  const text = unescapeRuns(String(input ?? '')).replace(HIDDEN, '')
  return text.split(KEY).slice(1).flatMap((after) => {
    const found = /^\s*([zr])([A-Za-z0-9_\-\s]*)/.exec(after.split(/https?:\/\//i)[0])
    const pieces = found ? found[2].split(/\s+/).filter(Boolean) : []
    return pieces.length ? [{ kind: found[1], pieces }] : []
  })
}

/* يصل القطع من أطولها إلى أقصرها (فقد تتبع الرمزَ كلمةٌ لاتينية ليست منه). ولا يُقبل وصلٌ إلا إن
   اجتاز فكّ الضغط وبصمة الملف، فلا يُقرأ رابط ناقص على أنه سليم */
async function readOne({ kind, pieces }) {
  let unverified = null // فُكّ ولم يجتز فحص الملف: تقول المعاينة سببه (نسخة أحدث، أو ملف ناقص)
  for (let n = Math.min(pieces.length, MAX_PIECES); n > 0; n--) {
    let text
    try {
      text = await decodeHash(`${KEY}${kind}${pieces.slice(0, n).join('')}`)
    } catch (e) {
      if (e.message === 'nodecompress') return { error: OLD_BROWSER }
      continue
    }
    try {
      decodeFile(text)
      return { text }
    } catch {
      unverified ??= text
    }
  }
  return unverified === null ? { error: brokenLink(pieces.join('').length) } : { text: unverified }
}

/** نص ملصوق (رسالة أو عدة رسائل) → لكل رابط بترتيبه { n, text } أو { n, error }. كلٌّ يُفك وحده،
    فلا يُسقط التالفُ السليمَ. والرابط المكرر مرة */
export async function readLinks(input) {
  const out = []
  const seen = new Set()
  for (const [i, link] of splitLinks(input).entries()) {
    const result = await readOne(link)
    if (result.text !== undefined) {
      if (seen.has(result.text)) continue
      seen.add(result.text)
    }
    out.push({ n: i + 1, ...result })
  }
  return out
}
