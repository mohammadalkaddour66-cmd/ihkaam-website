/* نغمتا «رجال الفجر»، تُولَّدان بـWeb Audio API بلا أي ملف صوتي: رنّةٌ ناعمة قصيرة عند
   تعليم اليوم، وأبهج قليلاً عند بلوغ محطة أو التمام. رنينٌ هادئ لا لحنٌ ولا إيقاع.
   الصوت زينة: كل خطأ (متصفح يمنعه أو لا يدعمه) يُبتلع، ولا يعطّل تعليم اليوم. */
const KEY = 'ihkaam-fajr-muted'

/* [التردد، بعد كم ثانية، مدة الخفوت، الشدة] */
export const CHIMES = {
  day: [[783.99, 0, 0.5, 0.9], [1174.66, 0.11, 0.65, 0.7]],
  cheer: [[783.99, 0, 0.45, 0.75], [987.77, 0.1, 0.45, 0.75], [1174.66, 0.2, 0.55, 0.75], [1567.98, 0.32, 0.9, 0.8], [2349.32, 0.46, 0.7, 0.22]],
}
const VOLUME = 0.2

let muted = null
const listeners = new Set()

export const soundStore = {
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn) },
  muted() {
    if (muted === null) {
      try { muted = localStorage.getItem(KEY) === '1' } catch { muted = false }
    }
    return muted
  },
  setMuted(value) {
    muted = !!value
    try { localStorage.setItem(KEY, muted ? '1' : '0') } catch { /* يكفي لهذه الزيارة */ }
    listeners.forEach((fn) => fn())
  },
}

let audio = null

function context() {
  const Audio = globalThis.AudioContext || globalThis.webkitAudioContext
  if (!Audio) return null
  if (!audio || audio.state === 'closed') audio = new Audio()
  /* آيفون يوقف الصوت بعد مكالمة أو خروج من الصفحة: يُستأنف داخل ضغطة المستخدم */
  if (audio.state !== 'running') audio.resume?.()?.catch?.(() => {})
  return audio
}

function ring(ac, out, [freq, delay, fade, level]) {
  const at = ac.currentTime + 0.02 + delay
  /* النغمة وتوافقيّةٌ خافتة فوقها تخفت أسرع: رنين جرسٍ صغير لا صفير */
  for (const [ratio, share, length] of [[1, 1, 1], [2.76, 0.16, 0.45]]) {
    const osc = ac.createOscillator()
    const gain = ac.createGain()
    const end = at + fade * length
    osc.type = 'sine'
    osc.frequency.setValueAtTime(freq * ratio, at)
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(level * share, at + 0.012)
    gain.gain.exponentialRampToValueAtTime(0.0001, end)
    osc.connect(gain)
    gain.connect(out)
    osc.start(at)
    osc.stop(end + 0.02)
  }
}

/* يعيد true إن بدأ العزف. يُستدعى من داخل ضغطة المستخدم وإلا حجبه المتصفح */
export function playChime(kind) {
  try {
    if (soundStore.muted() || !CHIMES[kind]) return false
    const ac = context()
    if (!ac) return false
    const out = ac.createGain()
    out.gain.value = VOLUME
    out.connect(ac.destination)
    CHIMES[kind].forEach((note) => ring(ac, out, note))
    return true
  } catch {
    return false
  }
}
