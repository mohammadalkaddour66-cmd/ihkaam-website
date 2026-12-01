/* ══════════════════════════════════════════════════════════════════
   عامل خدمة «رجال الفجر للمساجد» (dist/fajr-masjid-sw.js). يعمل بعد prerender.

   أسماء حزم Vite تتغيّر مع كل بناء، فتُقرأ قائمة ملفات الصفحة من خريطة البناء
   (dist/.vite/manifest.json) ومن رأس صفحتها المولَّدة، لا تُكتب بيد. ثم تُحذف الخريطة
   فلا تُنشر.

   السلوك: يُخزَّن كل شيء عند التثبيت، وتُخدم الصفحة وملفاتها من المخزَّن أولاً: تفتح فوراً
   ولو ضعف النت أو انقطع، ولا تختلط نسختان. والنسخة الجديدة تُخزَّن في الخلفية وتنتظر
   موافقة المستخدم (زر التحديث) أو إغلاق الصفحة. نطاقه /fajr/masjid وحده.
   ══════════════════════════════════════════════════════════════════ */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const DIST = path.join(ROOT, 'dist')
const PAGE = '/fajr/masjid'
const PAGE_FILE = path.join(DIST, 'fajr', 'masjid.html')
const MAP_FILE = path.join(DIST, '.vite', 'manifest.json')
const ENTRY = 'index.html'
/* صفحة المساجد، وأداة الشهادات التي تنتقل إليها داخل الموقع: تُخزَّن حزمها معها، فلا يطلب
   بناءٌ مخزَّن حزمةً حذفها نشرٌ أحدث */
const ROUTES = ['src/pages/FajrMasjidPage.jsx', 'src/pages/tools/CertificateTool.jsx']
/* ملفات من public تطلبها الصفحة وليست في رأسها */
const PUBLIC = [
  '/fonts/qomra-light.woff2', '/fonts/qomra-regular.woff2', '/fonts/qomra-bold.woff2', '/fonts/cairo-latin.woff2',
  '/tools/fajr/title.svg', '/tools/fajr/title-stacked.svg', '/tools/fajr/icon-192.png', '/tools/fajr/apple-touch-icon.png',
  '/fajr-masjid.webmanifest',
]

const fail = (msg) => { console.error(`[fajr-sw] ${msg}`); process.exit(1) }
if (!fs.existsSync(MAP_FILE)) fail('dist/.vite/manifest.json غير موجود — شغّل البناء كاملاً (npm run build)')
if (!fs.existsSync(PAGE_FILE)) fail('dist/fajr/masjid.html غير موجود — شغّل prerender أولاً')

const map = JSON.parse(fs.readFileSync(MAP_FILE, 'utf8'))
const files = new Set(PUBLIC)

/* حزمة المدخل وما تستورده ثابتاً، وهاتان الصفحتان وكل ما تستوردانه. استيرادات المدخل الكسولة
   صفحاتٌ أخرى، فلا تُخزَّن */
const seen = new Set()
function walk(key, lazy) {
  if (seen.has(key)) return
  seen.add(key)
  const chunk = map[key]
  if (!chunk) fail(`مفتاح غير موجود في خريطة البناء: ${key}`)
  for (const f of [chunk.file, ...(chunk.css || []), ...(chunk.assets || [])]) files.add(`/${f}`)
  for (const k of chunk.imports || []) walk(k, lazy)
  if (lazy) for (const k of chunk.dynamicImports || []) walk(k, lazy)
}
walk(ENTRY, false)
for (const route of ROUTES) walk(route, true)

/* ما يعلنه رأس الصفحة: الأنماط والخطوط المحمَّلة مسبقاً والأيقونات */
const html = fs.readFileSync(PAGE_FILE, 'utf8')
for (const [, url] of html.matchAll(/<(?:link|script)\b[^>]*?\b(?:href|src)="(\/[^"/][^"?#]*)"/g)) {
  if (url.endsWith('.xml')) continue // خريطة الموقع مذكورة في الرأس ولا تطلبها الصفحة
  if (fs.existsSync(path.join(DIST, url)) && fs.statSync(path.join(DIST, url)).isFile()) files.add(url)
}

const list = [...files].sort()
let bytes = fs.statSync(PAGE_FILE).size
const hash = crypto.createHash('sha1').update(html)
for (const url of list) {
  const file = path.join(DIST, url)
  if (!fs.existsSync(file)) fail(`ملف مطلوب للعمل بلا نت غير موجود: ${url}`)
  const data = fs.readFileSync(file)
  bytes += data.length
  hash.update(url).update(data)
}
const version = hash.digest('hex').slice(0, 12)

const sw = `/* يولّده scripts/make-fajr-sw.mjs. لا يُعدَّل بيد. */
const PREFIX = 'fajr-masjid-'
const CACHE = PREFIX + '${version}'
const PAGE = '${PAGE}'
const FILES = ${JSON.stringify(list)}
const KNOWN = new Set(FILES)

/* الصفحة وملفاتها معاً أو لا شيء: تثبيتٌ ناقص لا يصير «جاهزاً» */
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    await cache.addAll([PAGE, ...FILES].map((url) => new Request(url, { cache: url.startsWith('/assets/') ? 'default' : 'reload' })))
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k)))
    await self.clients.claim()
  })())
})

self.addEventListener('message', (event) => { if (event.data === 'activate') self.skipWaiting() })

async function cached(key, request) {
  const cache = await caches.open(CACHE)
  return (await cache.match(key, { ignoreVary: true })) || fetch(request)
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin) return
  if (request.mode === 'navigate') {
    if (url.pathname === PAGE || url.pathname === PAGE + '/') event.respondWith(cached(PAGE, request))
    return
  }
  if (KNOWN.has(url.pathname)) event.respondWith(cached(url.pathname, request))
})
`

fs.writeFileSync(path.join(DIST, 'fajr-masjid-sw.js'), sw)
fs.rmSync(path.join(DIST, '.vite'), { recursive: true, force: true })
console.log(`[fajr-sw] ${list.length + 1} ملفاً للعمل بلا نت (${(bytes / 1024).toFixed(0)} KB خام)، النسخة ${version}`)
