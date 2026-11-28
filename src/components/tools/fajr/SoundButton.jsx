import { useSyncExternalStore } from 'react'
import { Volume2, VolumeX } from 'lucide-react'
import { soundStore, playChime } from '../../../tools/fajr/sound.js'

/* كتم الصوت وتشغيله من الشريط العلوي. عند التشغيل تُسمع رنّة قصيرة، فيعرف أنه عاد */
export default function SoundButton() {
  const muted = useSyncExternalStore(soundStore.subscribe, soundStore.muted, () => false)
  const Icon = muted ? VolumeX : Volume2
  return (
    <button type="button" className={`fajr-sound${muted ? ' is-muted' : ''}`} aria-label={muted ? 'شغّل الصوت' : 'اكتم الصوت'}
      onClick={() => { soundStore.setMuted(!muted); if (muted) playChime('day') }}>
      <Icon size={20} strokeWidth={2.1} />
    </button>
  )
}
