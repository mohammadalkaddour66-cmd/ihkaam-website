/* تسجيل عامل الخدمة الخاص بـ/fajr/masjid (يكتبه scripts/make-fajr-sw.mjs بعد البناء)، وحال
   جاهزية الصفحة للعمل بلا نت. نطاقه هذه الصفحة وحدها، فلا يمسّ باقي الموقع. */
import { useCallback, useEffect, useState } from 'react'

const SCRIPT = '/fajr-masjid-sw.js'
const SCOPE = '/fajr/masjid'

/** status: 'preparing' | 'ready' | 'failed' | 'unsupported' · update: دالة التحديث إن وُجدت نسخة جديدة */
export function useOffline() {
  const [state, setState] = useState({ status: 'preparing', waiting: null })

  useEffect(() => {
    let alive = true
    const set = (next) => { if (alive) setState(next) }
    /* في التطوير لا ملف عامل. الوعد يؤجّل التغيير إلى ما بعد التأثير */
    if (!('serviceWorker' in navigator) || import.meta.env.DEV) {
      Promise.resolve().then(() => set({ status: 'unsupported', waiting: null }))
      return () => { alive = false }
    }
    const watch = (reg) => {
      const sync = () => set({
        status: reg.active ? 'ready' : reg.installing || reg.waiting ? 'preparing' : 'failed',
        waiting: reg.active && reg.waiting ? reg.waiting : null,
      })
      const follow = () => reg.installing?.addEventListener('statechange', sync)
      reg.addEventListener('updatefound', () => { follow(); sync() })
      follow()
      sync()
    }
    navigator.serviceWorker.register(SCRIPT, { scope: SCOPE })
      .then(watch)
      .catch(async () => {
        /* بلا نت قد يتعذّر التسجيل والعامل السابق قائم */
        const reg = await navigator.serviceWorker.getRegistration(SCOPE).catch(() => null)
        if (reg) watch(reg)
        else set({ status: 'failed', waiting: null })
      })
    return () => { alive = false }
  }, [])

  const { waiting } = state
  const apply = useCallback(() => {
    if (!waiting) return
    waiting.addEventListener('statechange', () => { if (waiting.state === 'activated') window.location.reload() })
    waiting.postMessage('activate')
  }, [waiting])

  return { status: state.status, update: waiting ? apply : null }
}
