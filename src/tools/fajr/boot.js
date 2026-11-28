// التقاط الرابط الشخصي لحظة الإقلاع: يُنقل ما بعد # إلى الذاكرة ويُمسح من شريط العنوان
// قبل أن يعمل أي سكربت قياس، فلا تخرج أسماء الأطفال في عنوانٍ يُسجَّل.
// يُستورد في main.jsx قبل تهيئة التطبيق، ويُعاد استعماله حين يُلصق رابط والصفحة مفتوحة.
import { extractPayload } from './payload.js'
import { captureInstall } from './install.js'

let pending = null
const listeners = new Set()

export function captureFajrLink() {
  if (typeof window === 'undefined') return
  const { pathname, search, hash } = window.location
  if (!/^\/fajr\/?$/.test(pathname)) return
  const p = extractPayload(hash)
  if (!p) return
  pending = p
  window.history.replaceState(window.history.state, '', pathname + search)
  listeners.forEach((fn) => fn())
}

export const pendingStore = {
  subscribe(fn) {
    listeners.add(fn)
    window.addEventListener('hashchange', captureFajrLink)
    return () => {
      listeners.delete(fn)
      window.removeEventListener('hashchange', captureFajrLink)
    }
  },
  get: () => pending,
  clear() {
    pending = null
    listeners.forEach((fn) => fn())
  },
}

captureFajrLink()
captureInstall()
