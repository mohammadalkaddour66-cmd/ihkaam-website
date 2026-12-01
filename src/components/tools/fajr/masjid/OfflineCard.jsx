import { useEffect, useState } from 'react'
import { CloudOff, Loader, SquarePlus } from 'lucide-react'
import Sheet from '../Sheet.jsx'
import SettingRow from './SettingRow.jsx'
import { btn, gold } from '../ui.js'
import { useInstallAction } from './useInstallAction.jsx'

const TEXT = {
  preparing: [Loader, 'تُجهَّز للعمل بلا نت…', 'أبقِ الصفحة مفتوحة ومتصلة لحظات.'],
  failed: [CloudOff, 'لم تُجهَّز للعمل بلا نت', 'أعد فتح الصفحة وأنت متصل، ولا تعتمد عليها في المسجد قبل أن تظهر «تعمل بلا نت» أعلى «الإعداد».'],
  unsupported: [CloudOff, 'هذا المتصفح لا يعمل بلا نت', 'افتح الصفحة في Chrome أو Safari.'],
}

/* «تُجهَّز» تمرّ لحظةً في كل فتح، فلا تُعرض إلا إن طالت، كي لا تقفز القائمة تحت الإصبع */
function useTrouble(status) {
  const [late, setLate] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setLate(true), 2500)
    return () => clearTimeout(timer)
  }, [])
  return status !== 'ready' && (status !== 'preparing' || late)
}

/* سطر التنبيه فوق التفقّد: يظهر إن لم تجهز، ويفتح «الإعداد» حيث التفصيل */
export function OfflineNote({ status, onClick }) {
  const trouble = useTrouble(status)
  /* في التطوير لا عامل خدمة، فلا يُزحم التنبيه المعاينة */
  if (import.meta.env.DEV || !trouble) return null
  const [Icon, title] = TEXT[status]
  return (
    <button type="button" onClick={onClick} className="fm-offline">
      <Icon size={17} aria-hidden className="shrink-0" /> {title}
    </button>
  )
}

/* سطرا الجهاز في قائمة «الإعداد»: التثبيت حيث يمكن، والعمل بلا نت إن لم تجهز (ومتى جهزت تكفي
   علامتها في أعلى الصفحة). التفصيل في نافذة، لا في القائمة */
export default function DeviceRows({ offline }) {
  const { how, press, sheet: installSheet } = useInstallAction()
  const trouble = useTrouble(offline.status)
  const [sheet, setSheet] = useState('') // '' | 'offline'
  const [Icon, title, text] = TEXT[offline.status] || []
  return (
    <>
      {how && <SettingRow icon={SquarePlus} title="ثبّت الأداة" value="أيقونة على الشاشة الرئيسية" act={how === 'prompt'} onClick={press} />}
      {installSheet}
      {trouble && <SettingRow icon={Icon} title={title} value="اضغط لتعرف الحل" warn onClick={() => setSheet('offline')} />}
      {sheet === 'offline' && trouble && (
        <Sheet title={title} onClose={() => setSheet('')}>
          <p className="fajr-sheet-text">{text}</p>
          <button type="button" onClick={() => setSheet('')} className={`${btn} w-full mt-4`} style={gold}>فهمت</button>
        </Sheet>
      )}
    </>
  )
}
