/* العدّاد المجهول: يُرسَل اسم الحدث وحده (functions/api/fajr-count.js). لا اسم ولا معرّف ولا
   كوكيز. يعمل على نطاق الموقع المنشور فقط، فتجارب التطوير والمعاينة لا تدخل الأرقام. */
const LIVE = /^(www\.)?ihkaam\.app$/

export function track(event) {
  try {
    if (!LIVE.test(window.location.hostname)) return
    if (navigator.sendBeacon?.('/api/fajr-count', event)) return
    fetch('/api/fajr-count', { method: 'POST', body: event, keepalive: true }).catch(() => {})
  } catch { /* العدّ لا يعطّل الأداة أبداً */ }
}

let visited = false
export function trackVisit(inApp) {
  if (visited) return
  visited = true
  track('visit')
  if (inApp) track('inapp')
}
