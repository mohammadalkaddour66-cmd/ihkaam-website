// نقل الملف برابط بدل ملف: نص الملف نفسه (encodeFile) يُضغط ويوضع في جزء # من الرابط، وهو جزءٌ لا
// يرسله المتصفح إلى الخادم. يضغطه المشرف في واتساب فتفتح الأداة وتعرض المجموعة، بلا «تنزيلات»
// ولا منتقي ملفات (ملف .txt الصغير يُحفظ تلقائياً في مجلد واتساب الخاص ولا يجده المشرف).
// الصيغة: #g=<z|r><base64url>. z: مضغوط gzip، وr: خام لمتصفح بلا ضغط. والتحقق ببصمة الملف نفسها.
const KEY = '#g='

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
