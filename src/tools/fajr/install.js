/* ══════════════════════════════════════════════════════════════════
   تثبيت «رجال الفجر» على الشاشة الرئيسية. بلا استيرادات: يدخل الحزمة الأولى
   للموقع (boot.js)، لأن حدث beforeinstallprompt يأتي مرة واحدة وقد يسبق
   تحميل الصفحة. ومعه وسوم الرأس الخاصة بـ/fajr: الأيقونة واسمها ولون الشريط.

   ملف manifest لا يُعلن على آيفون عمداً: لو رآه Safari لفتح الأيقونة على
   start_url وأسقط ما بعد #، وهو ما يحمل تقدّم الأطفال إلى الأيقونة (التطبيق
   المثبَّت على آيفون له تخزين منفصل عن المتصفح).
   ══════════════════════════════════════════════════════════════════ */
/* صفحة الأهل وصفحة المساجد: لكلٍّ اسمها وملف manifest لها. وصفحة المساجد لا تحمل بيانات في
   العنوان، فيُعلن ملفها على آيفون أيضاً */
const HEADS = {
  family: { name: 'رجال الفجر', manifest: '/fajr.webmanifest', onIOS: false },
  masjid: { name: 'فجر المسجد', manifest: '/fajr-masjid.webmanifest', onIOS: true },
}
const variantOf = (path) => (/^\/fajr\/?$/.test(path) ? 'family' : /^\/fajr\/masjid\/?$/.test(path) ? 'masjid' : null)

export function isIOS(ua, touchPoints = 0) {
  return /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1)
}

/* Safari نفسه على آيفون أو آيباد: لا Chrome ولا Firefox ولا متصفح داخل تطبيق */
export function isIOSSafari(ua, touchPoints = 0) {
  return isIOS(ua, touchPoints) && /Safari\//.test(ua) && /Version\//.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\/|Instagram|FBAN|FBAV|FB_IAB|FBIOS/i.test(ua)
}

/* ── وسوم الرأس: تُضاف عند دخول الصفحة وتُعاد كما كانت عند الخروج ── */
let undo = null
let current = null // آخر صفحة طُبّقت وسومها

export function applyFajrHead(variant = 'family') {
  if (typeof document === 'undefined') return () => {}
  if (undo && current === variant) return undo
  undo?.()
  /* طلب تثبيت التُقط لصفحة أخرى يثبّت تطبيقها هي، فيُسقط */
  if (current && current !== variant) update({ prompt: null, installed: false })
  current = variant
  const head = HEADS[variant]
  const restore = []
  const put = (selector, tag, attrs) => {
    let el = document.head.querySelector(selector)
    if (el) {
      const before = Object.keys(attrs).map((k) => [k, el.getAttribute(k)])
      restore.push(() => before.forEach(([k, v]) => (v === null ? el.removeAttribute(k) : el.setAttribute(k, v))))
    } else {
      el = document.createElement(tag)
      document.head.appendChild(el)
      restore.push(() => el.remove())
    }
    Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v))
  }
  const meta = (name, content) => put(`meta[name="${name}"]`, 'meta', { name, content })

  put('link[rel="apple-touch-icon"]', 'link', { rel: 'apple-touch-icon', href: '/tools/fajr/apple-touch-icon.png' })
  meta('apple-mobile-web-app-title', head.name)
  meta('application-name', head.name)
  meta('apple-mobile-web-app-capable', 'yes')
  meta('mobile-web-app-capable', 'yes')
  meta('apple-mobile-web-app-status-bar-style', 'black')
  meta('theme-color', '#050811')
  if (head.onIOS || !isIOS(navigator.userAgent, navigator.maxTouchPoints)) put('link[rel="manifest"]', 'link', { rel: 'manifest', href: head.manifest })

  undo = () => { restore.forEach((fn) => fn()); undo = null }
  return undo
}

/* ── طلب التثبيت (أندرويد وChrome) ── */
let state = { prompt: null, installed: false }
const listeners = new Set()
const update = (next) => { state = next; listeners.forEach((fn) => fn()) }

export const installStore = {
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) },
  get: () => state,
  /* نافذة المتصفح نفسه، بضغطة واحدة. الحدث يُستعمل مرة، فيُفرَّغ بعدها */
  async install() {
    const e = state.prompt
    if (!e) return null
    update({ ...state, prompt: null })
    await e.prompt()
    const { outcome } = await e.userChoice
    if (outcome === 'accepted') update({ prompt: null, installed: true })
    return outcome
  },
}

export function captureInstall() {
  if (typeof window === 'undefined') return
  window.addEventListener('beforeinstallprompt', (e) => {
    if (!variantOf(window.location.pathname)) return // بقية الموقع على سلوك المتصفح
    e.preventDefault()
    update({ prompt: e, installed: false })
  })
  window.addEventListener('appinstalled', () => update({ prompt: null, installed: true }))
  const variant = variantOf(window.location.pathname)
  if (variant) applyFajrHead(variant)
}
