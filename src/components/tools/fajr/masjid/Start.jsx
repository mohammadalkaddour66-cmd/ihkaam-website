import { useEffect, useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, Home, ClipboardCheck, Users, UserRound } from 'lucide-react'
import { SkyLayers, Mosque } from '../Scene.jsx'
import CampaignForm from './CampaignForm.jsx'
import ImportButton from './ImportButton.jsx'
import { InstallCard } from './InstallCard.jsx'
import PasteLink from './PasteLink.jsx'
import { openLayer } from '../backLayer.js'
import { gold } from '../ui.js'
import { TOOL_CREDIT_LEAD, TOOL_CREDIT_LINK, TOOL_CREDIT_URL } from '../../../../config/tools'

const FAQ = [
  ['أين تُحفظ أسماء الأطفال؟', 'في متصفح جوالك فقط، بلا تسجيل ولا خادم. إن ضاع الهاتف أو مُسح المتصفح ضاع ما بعد آخر نسخة، فاحفظ نسخة احتياطية كل بضعة أيام. ولأكثر من مشرف: المدير يرسل لكل مشرف مجموعته، والمشرف يرسل تفقّده للمدير.'],
  ['هل تعمل بلا إنترنت؟', 'نعم، بعد فتحها مرة وأنت متصل وظهور «تعمل بلا نت» أعلى «الإعداد». يلزم النت لإرسال الرسائل والملفات ولإصدار الشهادات.'],
]

/* الدور أولاً: لا يرى المستخدم إلا ما يخصّه. ولي الأمر أداته على /fajr */
const ROLES = [
  { key: 'parent', Icon: Home, title: 'ولي أمر', text: 'أتابع فجر أولادي في البيت', href: '/fajr' },
  { key: 'supervisor', Icon: ClipboardCheck, title: 'مشرف مجموعة', text: 'وصلني ملف من مدير الحملة' },
  { key: 'manager', Icon: Users, title: 'مدير الحملة', text: 'أنشئ الحملة وأجمع ملفات المشرفين' },
  { key: 'solo', Icon: UserRound, title: 'أتفقّد وحدي', text: 'مجموعة أتابعها بنفسي، بلا مدير ولا مشرفين' },
]

/* من يُنشئ حملة على جهازه (المدير، ومن يتفقّد وحده) */
const CREATE = {
  manager: { title: 'ابدأ حملة المسجد', submit: 'ابدأ الحملة' },
  solo: { title: 'ابدأ التفقّد وحدك', submit: 'ابدأ وأضف الأسماء' },
}

/* أول زيارة: اختيار الدور، ثم خطوته وحدها. قائمة الأدوار ظاهرة في HTML المولَّد */
export default function Start({ ready, today, onCreate, onFiles }) {
  const [step, setStep] = useState('') // '' اختيار الدور · 'supervisor' · 'manager' · 'solo'
  /* «رجوع» الهاتف يعود إلى اختيار الدور، لا يغادر الأداة */
  useEffect(() => (step ? openLayer(() => setStep('')) : undefined), [step])
  useEffect(() => { window.scrollTo(0, 0) }, [step])

  const head = (title) => (
    <div className="flex items-center justify-between gap-3">
      <h2 id="fm-step" className="font-black text-[21px] text-[#FBF3E0]">{title}</h2>
      <button type="button" onClick={() => setStep('')} className="fajr-ghost inline-flex items-center gap-1"><ChevronRight size={16} /> غيّر الدور</button>
    </div>
  )

  return (
    <>
      <header className="fajr-hero">
        <SkyLayers p={0.55} />
        <div className="fajr-hero-text">
          <p className="fajr-eyebrow">للمشرفين والمساجد</p>
          <h1><span className="sr-only">رجال الفجر للمساجد</span><span className="fajr-title is-stacked" aria-hidden /></h1>
          <p className="fajr-hero-sub">تفقّد أطفال المسجد بعد الفجر في دقيقة، ثم كرّم الملتزمين بشهادات.</p>
        </div>
        <Mosque p={0.55} />
      </header>

      <main className="fm-main">
        <InstallCard />
        {step === '' && (
          <section className="fajr-panel fajr-start-form space-y-2.5" aria-labelledby="fm-who">
            <h2 id="fm-who" className="font-black text-[21px] text-[#FBF3E0]">من أنت؟</h2>
            {ROLES.map(({ key, Icon, title, text, href }) => {
              const inside = (
                <>
                  <span className="fm-role-ico" aria-hidden><Icon size={22} /></span>
                  <span className="min-w-0 flex-1"><b>{title}</b><small>{text}</small></span>
                  <ChevronLeft size={18} className="shrink-0 opacity-60" aria-hidden />
                </>
              )
              return href
                ? <a key={key} href={href} className="fm-role">{inside}</a>
                : <button key={key} type="button" onClick={() => setStep(key)} className="fm-role">{inside}</button>
            })}
            {/* ملف مجموعة من المدير، أو نسخة احتياطية: الأداة تعرف الدور من الملف */}
            <div className="pt-2">
              <ImportButton onFiles={onFiles} label="استلمت ملفاً" />
              <p className="fajr-hint text-center">ملف مجموعتك من المدير، أو نسخة احتياطية حفظتها.</p>
            </div>
          </section>
        )}

        {step === 'supervisor' && (
          <section className="fajr-panel fajr-start-form space-y-3.5" aria-labelledby="fm-step">
            {head('استلم مجموعتك')}
            <ol className="fm-steps">
              <li>افتح رسالة المدير في واتساب واضغط الرابط الذي فيها. تفتح الأداة وتعرض مجموعتك.</li>
              <li>اضغط «استلمها على هذا الجهاز».</li>
            </ol>
            {/* دورٌ اختير: لا يُقبل هنا إلا ملف مجموعة (أو نسخة مشرف) */}
            {/* من أيقونة مثبَّتة لا يفتحها الرابط (آيفون): يلصق الرسالة هنا. وإن أرسل المدير ملفاً: الزر */}
            <PasteLink onTexts={(texts) => onFiles(texts.map((text) => ({ name: 'رابط المجموعة', text })), 'supervisor')} />
            <ImportButton onFiles={(files) => onFiles(files, 'supervisor')} label="أرسل لي المدير ملفاً" style={gold} />
            <p className="fajr-hint text-center">لم يصلك ملف؟ اطلبه من مدير الحملة. ولا مدير لك؟ غيّر الدور واختر «أتفقّد وحدي».</p>
          </section>
        )}

        {CREATE[step] && (
          <section className="fajr-panel fajr-start-form" aria-labelledby="fm-step">
            <div className="mb-4">{head(CREATE[step].title)}</div>
            {ready
              ? <CampaignForm key={`${step}-${today}`} today={today} submitLabel={CREATE[step].submit} onSubmit={(values) => onCreate(values, step)} />
              : <p className="fajr-wait fm-wait">تُحضَّر الأداة…</p>}
          </section>
        )}

        {step === '' && (
          <section aria-labelledby="fm-faq" className="fajr-panel fajr-faq">
            <h3 id="fm-faq" className="fajr-sec-title">أسئلة المشرفين</h3>
            {FAQ.map(([q, a]) => (
              <details key={q} className="group">
                <summary>{q}<ChevronDown size={18} className="shrink-0 transition-transform group-open:rotate-180" color="#F1CC7C" /></summary>
                <p>{a}</p>
              </details>
            ))}
          </section>
        )}

        <footer className="fajr-credit">
          <a href={TOOL_CREDIT_URL} className="fajr-credit-by">{TOOL_CREDIT_LEAD} <span dir="ltr">{TOOL_CREDIT_LINK}</span></a>
        </footer>
      </main>
    </>
  )
}
