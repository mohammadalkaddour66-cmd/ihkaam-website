import { useState, useSyncExternalStore } from 'react'
import { useNavigate } from 'react-router-dom'
import { Award, WifiOff } from 'lucide-react'
import Sheet from '../Sheet.jsx'
import { btn, gold, soft } from '../ui.js'
import { liveGroups, unresolvedDays } from '../../../../tools/fajr/masjid/core.js'
import { heroes, batches, certPayload, CERT_KEY, CERT_URL, BATCH } from '../../../../tools/fajr/masjid/certs.js'

function watchOnline(fn) {
  window.addEventListener('online', fn)
  window.addEventListener('offline', fn)
  return () => { window.removeEventListener('online', fn); window.removeEventListener('offline', fn) }
}
const useOnline = () => useSyncExternalStore(watchOnline, () => navigator.onLine, () => true)

/* شهادات الأبطال: نافذة تُفتح من «الإعداد»، للمدير ولمن يتفقّد وحده (solo) */
export default function Certificates({ solo, campaign, today, onClose }) {
  const navigate = useNavigate()
  const online = useOnline()
  const [pending, setPending] = useState(null) // دفعة تنتظر تأكيداً لوجود أيام لم تُسجَّل
  const [error, setError] = useState('')

  const list = heroes(campaign)
  const parts = batches(list)
  const missed = liveGroups(campaign).map((g) => ({ g, n: unresolvedDays(campaign, g, today).length })).filter((m) => m.n)

  function create(part) {
    try {
      sessionStorage.setItem(CERT_KEY, JSON.stringify(certPayload(campaign, part)))
    } catch {
      setError('هذا المتصفح يمنع التخزين المؤقت، فتعذّر نقل الأسماء. افتح الصفحة في متصفح عادي.')
      setPending(null)
      return
    }
    navigate(CERT_URL)
  }
  const press = (part) => (missed.length ? setPending(part) : create(part))

  return (
    <Sheet title={pending ? 'ما زالت أيام لم تُسجَّل' : 'الشهادات'} onClose={onClose}>
      {pending ? (
        <>
          <p className="fajr-sheet-text">لا تُحسب حضوراً لأحد، فقد يغيب عن الشهادات من يستحقها. {solo ? 'سجّلها من «التفقّد»، أو علّمها «لم يُعقد تفقّد».' : 'اطلب من المشرف تسجيلها أو تعليمها «لم يُعقد تفقّد»، ثم استلم ملفه.'}</p>
          <ul className="fm-rows">
            {missed.map(({ g, n }) => <li key={g.id}><b className="min-w-0 flex-1 break-words">{g.name}</b><span className="fm-sub shrink-0">أيام: {n}</span></li>)}
          </ul>
          <button type="button" onClick={() => setPending(null)} className={`${btn} w-full mt-4`} style={gold}>أرجع وأحسمها</button>
          <button type="button" onClick={() => create(pending)} className={`${btn} w-full mt-2`} style={soft}>أنشئ الشهادات الآن كما هي</button>
        </>
      ) : (
        <div className="space-y-2.5">
          <p className="fajr-sheet-text">البطل من حضر {campaign.need} من {campaign.days}{list.length ? '' : '. لا بطل بعد.'}</p>
          {!online && parts.length > 0 && <p className="fm-warn"><WifiOff size={17} className="inline ms-1" /> إصدار الشهادات يحتاج اتصالاً بالإنترنت.</p>}
          {error && <p role="alert" className="fm-error">{error}</p>}
          {parts.length > 1 && <p className="fajr-note">الأبطال {list.length}، وتُولَّد الشهادات على دفعات من {BATCH}.</p>}
          {parts.map((part, i) => (
            <button key={i} type="button" disabled={!online} onClick={() => press(part)} className={`${btn} w-full`} style={gold}>
              <Award size={18} /> {parts.length > 1 ? `الدفعة ${i + 1}: ${part.length} شهادة` : `أنشئ الشهادات (${list.length})`}
            </button>
          ))}
        </div>
      )}
    </Sheet>
  )
}
