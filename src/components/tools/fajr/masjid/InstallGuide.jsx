import { Ellipsis, Share, SquarePlus } from 'lucide-react'
import Sheet from '../Sheet.jsx'
import { btn, gold } from '../ui.js'
import { useEnv } from '../store.js'

/* خطوات التثبيت حسب الجهاز. env.app: متصفح داخل تطبيق (إنستغرام، واتساب…) لا يثبّت أبداً */
function steps(how, app) {
  if (how === 'ios') {
    return [
      ['اضغط زر المشاركة', 'أسفل Safari (أو داخل زر ⋯)', <><Share size={28} color="#4DA3FF" /><Ellipsis size={22} color="rgba(251,243,224,.5)" /></>],
      ['اختر «إضافة إلى الشاشة الرئيسية»', 'مرّر القائمة للأسفل إن لم تظهر', <span className="fajr-ios-row"><span>إضافة إلى الشاشة الرئيسية</span><SquarePlus size={20} /></span>],
      ['اضغط «إضافة»', 'ثم افتح الأيقونة، وأدخل الأسماء من داخلها', <span className="fajr-ios-add">إضافة</span>],
    ]
  }
  if (app) {
    return [
      ['افتح الصفحة في المتصفح', `أنت داخل متصفح ${app}، وهو لا يثبّت الأيقونة. اضغط ⋮ ثم «فتح في المتصفح»`, <Ellipsis size={24} color="rgba(251,243,224,.7)" />],
      ['ثم اضغط «ثبّت الأداة» من جديد', 'أو ⋮ ثم «تثبيت التطبيق»', <SquarePlus size={24} color="#F1CC7C" />],
    ]
  }
  return [
    ['اضغط ⋮ أعلى المتصفح', 'في Chrome: الثلاث نقاط أعلى الشاشة', <Ellipsis size={24} color="rgba(251,243,224,.7)" />],
    ['اختر «تثبيت التطبيق»', 'أو «إضافة إلى الشاشة الرئيسية»', <span className="fajr-ios-row"><span>تثبيت التطبيق</span><SquarePlus size={20} /></span>],
    ['اضغط «تثبيت»', 'تظهر الأيقونة على شاشتك، وافتح الأداة منها', <span className="fajr-ios-add">تثبيت</span>],
  ]
}

export default function InstallGuide({ how, onClose }) {
  const env = useEnv()
  const list = steps(how, env?.app)
  return (
    <Sheet title={how === 'ios' ? 'ثبّت الأداة على آيفون' : 'ثبّت الأداة على جوالك'} onClose={onClose}>
      <ol className="space-y-2.5">
        {list.map(([title, sub, art], i) => (
          <li key={title} className="fajr-ios-step">
            <span className="fajr-ios-num" aria-hidden>{i + 1}</span>
            <div className="min-w-0 flex-1">
              <p className="text-[15.5px] leading-[1.6] font-extrabold text-[#FBF3E0]">{title}</p>
              <p className="text-[13px] leading-[1.7] text-[rgba(251,243,224,.62)]">{sub}</p>
              <div className="fajr-ios-art" aria-hidden>{art}</div>
            </div>
          </li>
        ))}
      </ol>
      {how === 'ios' && <p className="fm-warn mt-3">ثبّتها قبل إدخال الأسماء: بيانات الأيقونة على آيفون منفصلة عن Safari.</p>}
      <button type="button" onClick={onClose} className={`${btn} w-full mt-4`} style={gold}>فهمت</button>
    </Sheet>
  )
}

