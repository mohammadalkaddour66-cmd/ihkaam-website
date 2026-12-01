import { useState } from 'react'
import InstallGuide from './InstallGuide.jsx'
import { useInstall } from '../useInstall.js'
import { installStore } from '../../../../tools/fajr/install.js'

/* ضغطة «ثبّت»: النافذة الأصلية إن وُجدت، وإلا الشرح */
export function useInstallAction() {
  const how = useInstall({ manual: true })
  const [guide, setGuide] = useState(false)
  const press = () => {
    if (how === 'prompt') installStore.install().catch(() => {})
    else setGuide(true)
  }
  const sheet = guide && <InstallGuide how={how} onClose={() => setGuide(false)} />
  return { how, press, sheet }
}

