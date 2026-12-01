import { useSyncExternalStore } from 'react'
import { installStore, isIOSSafari } from '../../../tools/fajr/install.js'

const subscribeNone = () => () => {}
/* 'standalone' مثبَّتة ومفتوحة من أيقونتها · 'ios' Safari على آيفون · 'web' أي متصفح غيرهما */
const platform = () => {
  if (window.matchMedia('(display-mode: standalone)').matches || navigator.standalone) return 'standalone'
  return isIOSSafari(navigator.userAgent, navigator.maxTouchPoints) ? 'ios' : 'web'
}

/* طريقة التثبيت المتاحة: 'prompt' ضغطة واحدة حيث يعرضها المتصفح (أندرويد وChrome)،
   و'ios' إرشاد مرسوم على Safari آيفون، و'' لا شيء (مثبَّتة، أو متصفح لا يتيحه).
   مع { manual: true } يعود 'manual' بدل '' لمن لم يعرض متصفحه نافذة التثبيت (لم يمرّ وقتها بعد،
   أو متصفح داخل تطبيق): فيبقى الزر ظاهراً ويشرح له من قائمة المتصفح */
export function useInstall({ manual = false } = {}) {
  const { prompt, installed } = useSyncExternalStore(installStore.subscribe, installStore.get, installStore.get)
  const where = useSyncExternalStore(subscribeNone, platform, () => '')
  if (where === 'standalone' || installed) return ''
  if (prompt) return 'prompt'
  if (where === 'ios') return 'ios'
  return manual && where === 'web' ? 'manual' : ''
}
