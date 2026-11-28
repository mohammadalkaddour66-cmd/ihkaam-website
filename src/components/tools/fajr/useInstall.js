import { useSyncExternalStore } from 'react'
import { installStore, isIOSSafari } from '../../../tools/fajr/install.js'

const subscribeNone = () => () => {}
/* 'standalone' مثبَّتة ومفتوحة من أيقونتها · 'ios' Safari على آيفون · '' غيرهما */
const platform = () => {
  if (window.matchMedia('(display-mode: standalone)').matches || navigator.standalone) return 'standalone'
  return isIOSSafari(navigator.userAgent, navigator.maxTouchPoints) ? 'ios' : ''
}

/* طريقة التثبيت المتاحة: 'prompt' ضغطة واحدة حيث يعرضها المتصفح (أندرويد وChrome)،
   و'ios' إرشاد مرسوم على Safari آيفون، و'' لا شيء (مثبَّتة، أو متصفح لا يتيحه) */
export function useInstall() {
  const { prompt, installed } = useSyncExternalStore(installStore.subscribe, installStore.get, installStore.get)
  const where = useSyncExternalStore(subscribeNone, platform, () => '')
  if (where === 'standalone' || installed) return ''
  if (prompt) return 'prompt'
  return where === 'ios' ? 'ios' : ''
}
