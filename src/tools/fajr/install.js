/* ══════════════════════════════════════════════════════════════════
   تثبيت «رجال الفجر» على الشاشة الرئيسية. بلا استيرادات: يدخل الحزمة الأولى
   للموقع (boot.js)، لأن حدث beforeinstallprompt يأتي مرة واحدة وقد يسبق
   تحميل الصفحة. ومعه وسوم الرأس الخاصة بـ/fajr: الأيقونة واسمها ولون الشريط.

   ملف manifest لا يُعلن على آيفون عمداً: لو رآه Safari لفتح الأيقونة على
   start_url وأسقط ما بعد #، وهو ما يحمل تقدّم الأطفال إلى الأيقونة (التطبيق
   المثبَّت على آيفون له تخزين منفصل عن المتصفح).
   ══════════════════════════════════════════════════════════════════ */
const onFajr = () => /^\/fajr\/?$/.test(window.location.pathname)

export function isIOS(ua, touchPoints = 0) {
  return /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && touchPoints > 1)
}

/* Safari نفسه على آيفون أو آيباد: لا Chrome ولا Firefox ولا متصفح داخل تطبيق */
export function isIOSSafari(ua, touchPoints = 0) {
  return isIOS(ua, touchPoints) && /Safari\//.test(ua) && /Version\//.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\/|Instagram|FBAN|FBAV|FB_IAB|FBIOS/i.test(ua)
}

/* ── وسوم الرأس: تُضاف عند دخول الصفحة وتُعاد كما كانت عند الخروج ── */
let undo = null

export function applyFajrHead() {
  if (typeof document === 'undefined') return () => {}
  if (undo) return undo
  const restore = []
  const set = (selector, tag, attrs) => {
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
  const meta = (name, content) => set(`meta[name="${name}"]`, 'meta', { name, content })

  set('link[rel="apple-touch-icon"]', 'link', { rel: 'apple-touch-icon', href: '/tools/fajr/apple-touch-icon.png' })
  meta('apple-mobile-web-app-title', 'رجال الفجر')
  meta('application-name', 'رجال الفجر')
  meta('apple-mobile-web-app-capable', 'yes')
  meta('mobile-web-app-capable', 'yes')
  meta('apple-mobile-web-app-status-bar-style', 'black')
  meta('theme-color', '#050811')
  if (!isIOS(navigator.userAgent, navigator.maxTouchPoints)) set('link[rel="manifest"]', 'link', { rel: 'manifest', href: '/fajr.webmanifest' })

  undo = () => { restore.forEach((fn) => fn()); undo = null }
  return undo
}

/* ── طلب التثبيت (أندرويد وChrome) ── */
let state = { prompt: null, installed: false }
const listeners = new Set()
const set = (next) => { state = next; listeners.forEach((fn) => fn()) }

export const installStore = {
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) },
  get: () => state,
  /* نافذة المتصفح نفسه، بضغطة واحدة. الحدث يُستعمل مرة، فيُفرَّغ بعدها */
  async install() {
    const e = state.prompt
    if (!e) return null
    set({ ...state, prompt: null })
    await e.prompt()
    const { outcome } = await e.userChoice
    if (outcome === 'accepted') set({ prompt: null, installed: true })
    return outcome
  },
}

export function captureInstall() {
  if (typeof window === 'undefined') return
  window.addEventListener('beforeinstallprompt', (e) => {
    if (!onFajr()) return // بقية الموقع على سلوك المتصفح
    e.preventDefault()
    set({ prompt: e, installed: false })
  })
  window.addEventListener('appinstalled', () => set({ prompt: null, installed: true }))
  if (onFajr()) applyFajrHead()
}
