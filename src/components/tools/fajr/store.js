/* ══════════════════════════════════════════════════════════════════
   تخزين «رجال الفجر» في المتصفح، وما يعرفه عن الجهاز: تاريخ اليوم، والمتصفح
   الداخلي. كلها مخازن خارجية تُقرأ بـuseSyncExternalStore: التوليد المسبق
   والتهيئة يريان null، ثم يرى المتصفح القيمة الحقيقية، فلا يختلف HTML.
   لا شيء هنا يُرسَل إلى خادم.
   ══════════════════════════════════════════════════════════════════ */
import { useSyncExternalStore } from 'react'
import { todayStr } from '../../../tools/quran/dates.js'
import { sanitizeKid, LIMITS } from '../../../tools/fajr/core.js'

const KEY = 'ihkaam-fajr-v1'
const EMPTY = { kids: [], active: null, seen: [], firstDay: null, returned: false, failed: false }

function read() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null')
    /* يُجرَّب الحفظ من البداية: متصفحٌ يمنعه يُنبَّه صاحبه قبل أن يعلّم أيامه */
    localStorage.setItem(`${KEY}-probe`, '1')
    localStorage.removeItem(`${KEY}-probe`)
    if (!raw) return EMPTY
    const kids = (Array.isArray(raw.kids) ? raw.kids : []).map(sanitizeKid).filter(Boolean).slice(0, LIMITS.maxKids)
    return {
      kids,
      active: raw.active || null,
      seen: Array.isArray(raw.seen) ? raw.seen : [],
      firstDay: raw.firstDay || null,
      returned: !!raw.returned,
      failed: false,
    }
  } catch {
    return { ...EMPTY, failed: true }
  }
}

function write({ kids, active, seen, firstDay, returned }) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ kids, active, seen, firstDay, returned }))
    return true
  } catch {
    return false
  }
}

let cache
const listeners = new Set()
const emit = () => listeners.forEach((fn) => fn())

export function getFajr() {
  cache ??= read()
  return cache
}

export function setFajr(update) {
  const prev = getFajr()
  const next = update(prev)
  if (next === prev) return
  cache = { ...next, failed: !write(next) }
  /* يطلب من المتصفح ألا يمحو التخزين عند ضيق المساحة؛ تجاهله لا يضر */
  if (!prev.kids.length && next.kids.length) navigator.storage?.persist?.().catch(() => {})
  emit()
}

function subscribe(fn) {
  listeners.add(fn)
  const sync = (e) => { if (e.key === KEY) { cache = read(); emit() } }
  window.addEventListener('storage', sync)
  return () => { listeners.delete(fn); window.removeEventListener('storage', sync) }
}

export const useFajr = () => useSyncExternalStore(subscribe, getFajr, () => null)

/* تاريخ اليوم يتجدّد والصفحة مفتوحة: يترك الأهل الصفحة ليلاً فيجدها الطفل فجراً على يومه */
function subscribeDay(fn) {
  const timer = setInterval(fn, 30000)
  const events = ['visibilitychange', 'focus', 'pageshow']
  events.forEach((e) => window.addEventListener(e, fn, true))
  return () => { clearInterval(timer); events.forEach((e) => window.removeEventListener(e, fn, true)) }
}
export const useLiveToday = () => useSyncExternalStore(subscribeDay, todayStr, () => null)

/* ── المتصفح الداخلي والمنصة ── */
export function detectEnv(ua = typeof navigator === 'undefined' ? '' : navigator.userAgent) {
  const app = /Instagram/i.test(ua) ? 'إنستغرام' : /FBAN|FBAV|FB_IAB|FBIOS|MessengerForiOS/i.test(ua) ? 'فيسبوك' : null
  const ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1)
  return { app, ios, android: /Android/i.test(ua) }
}
let env
const getEnv = () => (env ??= detectEnv())
const noSubscribe = () => () => {}
export const useEnv = () => useSyncExternalStore(noSubscribe, getEnv, () => null)
