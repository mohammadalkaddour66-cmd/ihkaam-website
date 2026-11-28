import { useEffect, useState, useSyncExternalStore } from 'react'
import { Plus, Check, Trash2, Award, Share2, Sunrise, Sparkles, ChevronDown, CalendarDays, CloudUpload } from 'lucide-react'
import PageMeta from '../components/layout/PageMeta'
import InstallButton, { InstallPopup } from '../components/tools/fajr/Install.jsx'
import KidForm from '../components/tools/fajr/KidForm.jsx'
import Sheet from '../components/tools/fajr/Sheet.jsx'
import OutputSheet from '../components/tools/fajr/OutputSheet.jsx'
import Backup, { InAppBanner } from '../components/tools/fajr/Backup.jsx'
import { GiftCard, GiftReveal } from '../components/tools/fajr/Gift.jsx'
import SoundButton from '../components/tools/fajr/SoundButton.jsx'
import { DaysView } from '../components/tools/fajr/Board.jsx'
import Prizes from '../components/tools/fajr/Prizes.jsx'
import SupervisorLink from '../components/tools/fajr/SupervisorLink.jsx'
import { SkyLayers, Mosque, WeekLanterns } from '../components/tools/fajr/Scene.jsx'
import { Count, TodayAction } from '../components/tools/fajr/Today.jsx'
import { useFajr, setFajr, useLiveToday, useEnv } from '../components/tools/fajr/store.js'
import { track, trackVisit } from '../components/tools/fajr/track.js'
import { btn, primary, gold, soft, chip } from '../components/tools/fajr/ui.js'
import {
  createKid, editKid, setDay, isDone, isComeback, milestoneFor, mergeKids, openGift, cellState, todayOffset, LIMITS, KID_COLORS,
} from '../tools/fajr/core.js'
import { decodeKids } from '../tools/fajr/link.js'
import { pendingStore } from '../tools/fajr/boot.js'
import { applyFajrHead } from '../tools/fajr/install.js'
import { playChime } from '../tools/fajr/sound.js'
import { SITE } from '../config/seo'
import { getTool, TOOL_CREDIT_LEAD, TOOL_CREDIT_LINK, TOOL_CREDIT_URL } from '../config/tools'

/* «رجال الفجر» (ihkaam.app/fajr): تحدي صلاة الفجر للأطفال. صفحة قائمة بذاتها بلا ترويسة
   الموقع ولا زر واتساب العائم: يستعملها طفل. كل بياناتها في المتصفح. */

const tool = getTool('fajr')

const patchKid = (id, fn) => setFajr((s) => ({ ...s, kids: s.kids.map((k) => (k.id === id ? fn(k) : k)) }))

export default function FajrPage() {
  const state = useFajr()
  const today = useLiveToday()
  const env = useEnv()
  const pending = useSyncExternalStore(pendingStore.subscribe, pendingStore.get, () => null)
  const ready = !!(state && today)
  const kids = ready ? state.kids : []
  const kid = kids.find((k) => k.id === state?.active) || kids[0] || null

  const [dialog, setDialog] = useState(null) // { type, … }
  const [tab, setTab] = useState('today')
  const [welcome, setWelcome] = useState('') // معرّف اللوحة التي عاد صاحبها بعد انقطاع
  const close = () => setDialog(null)

  useEffect(() => { window.scrollTo(0, 0) }, [])
  /* أيقونة الصفحة واسمها وملف manifest: لها وحدها، وتُعاد وسوم الموقع عند الخروج */
  useEffect(() => applyFajrHead(), [])
  useEffect(() => { if (env) trackVisit(!!env.app) }, [env])

  /* جهازٌ عاد في يوم غير يوم إنشاء لوحته: يُعدّ مرة واحدة */
  const cameBack = ready && !!kid && !state.returned && !!state.firstDay && today > state.firstDay
  useEffect(() => {
    if (!cameBack) return
    track('return')
    setFajr((s) => ({ ...s, returned: true }))
  }, [cameBack])

  /* رابط احتياطي فُتح: يُعرض ما سيضيفه، ولا يُستبدل شيء. وإن لم يُضف جديداً مرّ بصمت. */
  let restore = null
  if (ready && pending) {
    const incoming = decodeKids(pending)
    if (!incoming) restore = { bad: true }
    else if (!state.seen.includes(pending)) {
      const merged = mergeKids(state.kids, incoming)
      if (merged.changes.length) restore = merged
    }
  }
  const silent = ready && !!pending && !restore
  useEffect(() => { if (silent) pendingStore.clear() }, [silent])

  function settle(accept) {
    const payload = pending
    setFajr((s) => {
      const seen = [payload, ...s.seen].slice(0, 10)
      if (!accept) return { ...s, seen }
      const { kids: next, changes } = mergeKids(s.kids, decodeKids(payload))
      return { ...s, seen, kids: next, active: changes[0]?.id ?? s.active, firstDay: s.firstDay || today }
    })
    if (accept) track('restore')
    pendingStore.clear()
  }

  function addKid(values) {
    setFajr((s) => {
      const color = KID_COLORS.findIndex((_, i) => !s.kids.some((k) => k.color === i))
      const next = createKid({ ...values, color: color < 0 ? s.kids.length : color })
      return { ...s, kids: [...s.kids, next], active: next.id, firstDay: s.firstDay || today }
    })
    track('board')
    close()
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function mark(i) {
    const updated = setDay(kid, i, true, today)
    if (updated === kid) return
    const isToday = i === todayOffset(kid, today)
    let m = milestoneFor(updated)
    /* تعليم أيام ماضية بالتتابع لا يقاطعه احتفال، إلا الأسبوع والتمام */
    if (m && !isToday && !['week', 'complete'].includes(m.key)) m = null
    patchKid(kid.id, () => (m ? { ...updated, cheered: [...updated.cheered, m.key] } : updated))
    track('day')
    if (m?.key === 'complete') track('complete')
    setWelcome(isToday && isComeback(updated, i) ? kid.id : '')
    navigator.vibrate?.(35)
    /* داخل ضغطة المستخدم نفسها، وإلا حجب المتصفح الصوت. المحطة أبهج من اليوم العادي */
    if (m) playChime('cheer')
    else if (isToday) playChime('day')
    if (m) setDialog({ type: 'milestone', m })
  }

  const unmark = (i) => { if (isDone(kid, i)) setDialog({ type: 'unmark', i }) }

  /* هامش السماح: ولي الأمر يفتح الهدية بعد انتهاء المدة، وبالاحتفال نفسه */
  function awardGift() {
    patchKid(kid.id, (k) => openGift(k, today))
    playChime('cheer')
    setDialog({ type: 'gift-open' })
  }

  const empty = ready && !kid

  const sheets = (
    <>
      {restore ? (
        <Sheet title={restore.bad ? 'الرابط ناقص' : kids.length ? 'في هذا الرابط تقدّم' : 'استعادة تقدّمك'} onClose={() => (restore.bad ? pendingStore.clear() : settle(false))}>
          {restore.bad ? (
            <>
              <p className="fajr-sheet-text">لم نستطع قراءة الرابط. انسخه من رسالة واتساب كاملاً ثم افتحه من جديد.</p>
              <button type="button" onClick={() => pendingStore.clear()} className={`${btn} w-full mt-4`} style={primary}>حسناً</button>
            </>
          ) : (
            <>
              <ul className="space-y-2">
                {restore.changes.map((c) => (
                  <li key={c.id} className="flex items-center justify-between gap-3 rounded-2xl px-4 py-3" style={chip}>
                    <b className="text-[16px] text-[#FBF3E0]">{c.name}</b>
                    <span className="text-[13.5px] font-bold">{c.type === 'new' ? `${c.done} من ${c.total}` : c.type === 'gift' ? (c.opened ? 'تُفتح هدية البطل' : 'تُضاف هدية البطل') : `يصير ${c.done} من ${c.total}`}</span>
                  </li>
                ))}
              </ul>
              <p className="text-[13.5px] leading-[1.8] text-[rgba(251,243,224,.65)] mt-3">تُضاف هذه الأيام إلى ما على الجهاز، ولا يُمحى منه شيء.</p>
              <button type="button" onClick={() => settle(true)} className={`${btn} w-full mt-3`} style={gold}>{kids.length ? 'أضِفها' : 'استعد التقدّم'}</button>
              <button type="button" onClick={() => settle(false)} className={`${btn} w-full mt-2`} style={soft}>{kids.length ? 'تجاهل' : 'لا، أبدأ لوحة جديدة'}</button>
            </>
          )}
        </Sheet>
      ) : (
        <>
          {dialog?.type === 'kids' && kid && (
            <Sheet title="لوحات الأطفال" onClose={close}>
              <ul className="space-y-2">
                {kids.map((k) => {
                  const on = k.id === kid.id
                  const todayDone = cellState(k, todayOffset(k, today), today) === 'done'
                  return (
                    <li key={k.id}>
                      <button type="button" aria-current={on ? 'true' : undefined}
                        onClick={() => { setFajr((s) => ({ ...s, active: k.id })); setWelcome(''); close() }}
                        className="w-full flex items-center gap-3 rounded-2xl ps-2 pe-4 min-h-[56px] text-[16px] font-bold cursor-pointer"
                        style={on ? primary : chip}>
                        <span className="w-10 h-10 rounded-full grid place-items-center text-[16px] font-black shrink-0" style={{ background: KID_COLORS[k.color], color: '#fff' }}>
                          {todayDone ? <Check size={19} strokeWidth={3.5} aria-label="علّم اليوم" /> : [...k.name][0]}
                        </span>
                        <span className="flex-1 min-w-0 py-2 text-start leading-snug break-words">{k.name}</span>
                        <span className="text-[13.5px] tabular-nums opacity-80">{k.done.length} من {k.days}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
              {kids.length < LIMITS.maxKids && (
                <button type="button" onClick={() => setDialog({ type: 'add' })} className={`${btn} w-full mt-3`} style={gold}>
                  <Plus size={18} /> طفل آخر
                </button>
              )}
            </Sheet>
          )}
          {dialog?.type === 'add' && (
            <Sheet title="لوحة طفل آخر" onClose={close}><KidForm today={today} onSubmit={addKid} submitLabel="ابدأ التحدي" /></Sheet>
          )}
          {dialog?.type === 'edit' && kid && (
            <Sheet title={`تعديل لوحة ${kid.name}`} onClose={close}>
              <KidForm initial={kid} today={today} submitLabel="احفظ التعديل" onSubmit={(v) => { patchKid(kid.id, (k) => editKid(k, v)); close() }} />
              <button type="button" onClick={() => setDialog({ type: 'delete' })} className="w-full mt-3 inline-flex items-center justify-center gap-2 min-h-[46px] text-[14px] font-bold cursor-pointer" style={{ color: '#FFB4A0' }}>
                <Trash2 size={16} /> احذف هذه اللوحة
              </button>
            </Sheet>
          )}
          {dialog?.type === 'delete' && kid && (
            <Sheet title={`حذف لوحة ${kid.name}؟`} onClose={close}>
              <p className="fajr-sheet-text">تُحذف أيامه المنجزة ({kid.done.length}) من هذا الجهاز ولا يمكن استرجاعها إلا من رابط احتياطي.</p>
              <button type="button" onClick={() => { setFajr((s) => ({ ...s, kids: s.kids.filter((k) => k.id !== kid.id), active: null })); close() }} className={`${btn} w-full mt-4`} style={{ background: '#9B3B23', color: '#fff' }}>نعم، احذف</button>
              <button type="button" onClick={close} className={`${btn} w-full mt-2`} style={soft}>لا، أبقِها</button>
            </Sheet>
          )}
          {dialog?.type === 'unmark' && kid && (
            <Sheet title={`إلغاء تعليم اليوم ${dialog.i + 1}؟`} onClose={close}>
              <p className="fajr-sheet-text">هذا اليوم معلَّم منجزاً. ألغِه فقط إن ضغطت عليه خطأً.</p>
              <button type="button" onClick={close} className={`${btn} w-full mt-4`} style={primary}>أبقِه منجزاً</button>
              <button type="button" onClick={() => { patchKid(kid.id, (k) => setDay(k, dialog.i, false, today)); setWelcome(''); close() }} className={`${btn} w-full mt-2`} style={soft}>ألغِ التعليم</button>
            </Sheet>
          )}
          {dialog?.type === 'milestone' && kid && (
            <Sheet title={dialog.m.title} onClose={close}>
              <div className="relative text-center py-3">
                {/* مع الهدية يحلّ احتفال القفل محلّ ختم المحطة */}
                {!(dialog.m.key === 'complete' && kid.gift) && <span className="fajr-burst fajr-seal !inline-grid !w-24 !h-24"><Sunrise size={48} /></span>}
                <p className="font-black text-[19px] text-[#FBF3E0] mt-4">أحسنت يا {kid.name}!</p>
                <p className="fajr-sheet-text mt-1">{dialog.m.text}</p>
                {dialog.m.key === 'complete' && kid.gift && <GiftReveal name={kid.gift} />}
              </div>
              {dialog.m.share && <button type="button" onClick={() => setDialog({ type: 'output', kind: 'share' })} className={`${btn} w-full mt-2`} style={gold}><Share2 size={18} /> شارك فرحتك</button>}
              {dialog.m.key === 'complete' && <button type="button" onClick={() => setDialog({ type: 'output', kind: 'cert' })} className={`${btn} w-full mt-2`} style={primary}><Award size={18} /> خذ شهادتك</button>}
              <button type="button" onClick={close} className={`${btn} w-full mt-2`} style={soft}>تابع</button>
            </Sheet>
          )}
          {dialog?.type === 'gift' && kid && (
            <Sheet title={`فتح هدية ${kid.name}؟`} onClose={close}>
              <p className="fajr-sheet-text">هذا القرار لولي الأمر. أنجز {kid.name} {kid.done.length} من {kid.days}، وفتح هديته «{kid.gift}» يعود إليكم.</p>
              <button type="button" onClick={awardGift} className={`${btn} w-full mt-4`} style={gold}>نعم، افتحها</button>
              <button type="button" onClick={close} className={`${btn} w-full mt-2`} style={soft}>ليس الآن</button>
            </Sheet>
          )}
          {dialog?.type === 'gift-open' && kid && (
            <Sheet title={`مبارك يا ${kid.name}!`} onClose={close}>
              <div className="text-center"><GiftReveal name={kid.gift} /></div>
              <button type="button" onClick={close} className={`${btn} w-full mt-3`} style={gold}>تابع</button>
            </Sheet>
          )}
          {dialog?.type === 'output' && kid && <OutputSheet kind={dialog.kind} kid={kid} today={today} inApp={!!env?.app} onClose={close} />}
          {/* دعوة التثبيت عند الدخول: لا تزاحم نافذة أخرى ولا استعادة رابط */}
          {!dialog && ready && !pending && <InstallPopup kids={kids} />}
        </>
      )}
    </>
  )

  if (kid) {
    const p = kid.done.length / kid.days
    return (
      <div dir="rtl" className="fajr-app">
        <PageMeta title={tool.seoTitle} description={tool.seoDescription} image={`${SITE.origin}/og/tools/fajr.jpg`} />
        {env?.app && <InAppBanner env={env} kids={kids} />}
        <div className={`fajr-stage is-${tab}`}>
          <SkyLayers p={p} />
          <header className="fajr-bar">
            <button type="button" onClick={() => setDialog({ type: 'kids' })} className="fajr-kid" aria-label={`لوحة ${kid.name}: تبديل الطفل`}>
              <span className="fajr-avatar" style={{ background: KID_COLORS[kid.color] }}>{[...kid.name][0]}</span>
              <span className="fajr-kid-name">{kid.name}</span>
              <ChevronDown size={16} className="shrink-0 opacity-70" />
            </button>
            <h1 className="m-0"><span className="sr-only">رجال الفجر</span><span className="fajr-title" aria-hidden /></h1>
            <SoundButton />
          </header>
          {state?.failed && (
            <p role="alert" className="relative mx-4 rounded-2xl px-4 py-2.5 text-[13.5px] leading-[1.7] font-bold" style={{ background: '#F7E1D8', color: '#7C2D17' }}>
              هذا المتصفح لا يحفظ التقدّم. افتح الصفحة في متصفح عادي، أو احفظ رابطك على واتساب.
            </p>
          )}
          {tab === 'today' ? (
            <section className="fajr-today-sky" aria-label="اليوم">
              <div className="fajr-cluster">
                <Count kid={kid} />
                <WeekLanterns kid={kid} today={today} />
              </div>
              <Mosque p={p} />
            </section>
          ) : (
            <div className="fajr-scroll" key={tab}>
              {tab === 'days' && <DaysView key={kid.id} kid={kid} today={today} onMark={mark} onUnmark={unmark} onEdit={() => setDialog({ type: 'edit' })} />}
              {tab === 'prizes' && <Prizes kid={kid} today={today} onOpen={(kind) => setDialog({ type: 'output', kind })} />}
              {/* «الحفظ»: الآية والحديث تحت المخطوطة، وزرّان في وسط ما تبقّى من الشاشة */}
              {tab === 'save' && (
                <div className="fajr-pane fajr-save-pane">
                  <div className="fajr-ayat">
                    <blockquote className="fajr-aya">
                      <p>﴿وَقُرْآنَ الْفَجْرِ ۖ إِنَّ قُرْآنَ الْفَجْرِ كَانَ مَشْهُودًا﴾</p>
                      <cite>[الإسراء: 78]</cite>
                    </blockquote>
                    <blockquote className="fajr-hadith">
                      <p>قال رسول الله ﷺ: «مَنْ صَلَّى الصُّبْحَ فَهُوَ فِي ذِمَّةِ اللَّهِ»</p>
                      <cite>[رواه مسلم]</cite>
                    </blockquote>
                  </div>
                  <div className="fajr-save-actions">
                    <h2 className="sr-only">احفظ تقدّمك</h2>
                    <Backup kids={kids} />
                    <InstallButton kids={kids} />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
        {tab === 'today' && (
          <div className={`fajr-ground${kid.gift ? ' has-gift' : ''}`} aria-live="polite">
            {welcome === kid.id && <p className="text-center text-[14px] font-black mb-2" style={{ color: '#F1CC7C' }}>أهلاً بعودتك! أيامك السابقة كلها محفوظة لك.</p>}
            <GiftCard kid={kid} today={today} onOpen={() => setDialog({ type: 'gift' })} />
            <TodayAction kid={kid} today={today} onMark={mark} onUnmark={unmark} onCertificate={() => setDialog({ type: 'output', kind: 'cert' })} />
          </div>
        )}
        <TabBar tab={tab} onTab={setTab} />
        {sheets}
      </div>
    )
  }

  return (
    <div dir="rtl" className="fajr-start">
      <PageMeta title={tool.seoTitle} description={tool.seoDescription} image={`${SITE.origin}/og/tools/fajr.jpg`} />
      {env?.app && <InAppBanner env={env} kids={kids} />}

      <header className="fajr-hero">
        <SkyLayers p={0.55} />
        <div className="fajr-hero-text">
          <p className="fajr-eyebrow">تحدي صلاة الفجر للأطفال</p>
          <h1><span className="sr-only">رجال الفجر</span><span className="fajr-title is-stacked" aria-hidden /></h1>
          <p className="fajr-hero-sub">يعلّم ابنك يومه بيده، فيضيء فانوسٌ وتُشرق سماؤه يوماً بعد يوم.</p>
        </div>
        <Mosque p={0.55} />
      </header>

      <main className="fajr-pane fajr-start-body">
        {state?.failed && (
          <p role="alert" className="rounded-2xl px-4 py-3 text-[14px] leading-[1.8] font-bold" style={{ background: '#F7E1D8', color: '#7C2D17' }}>
            هذا المتصفح لا يحفظ التقدّم (قد يكون وضع التصفح الخاص). افتح الصفحة في متصفح عادي، أو احفظ رابطك على واتساب.
          </p>
        )}

        <section className="fajr-panel fajr-start-form" aria-labelledby="fajr-start">
          <h2 id="fajr-start" className="font-black text-[21px] text-[#FBF3E0] mb-4">ابدأ لوحة طفلك</h2>
          {empty
            ? <KidForm today={today} onSubmit={addKid} submitLabel="ابدأ التحدي" />
            : <p className="text-[15px] text-[rgba(251,243,224,.6)] py-8 text-center">تُحضَّر لوحتك…</p>}
        </section>

        <ul className="grid grid-cols-3 gap-2 text-center">
          {[[Sunrise, 'كل فجر ضغطة واحدة'], [Sparkles, 'فانوس يضيء وسماء تشرق'], [Award, 'شهادة باسمه في أي وقت']].map(([I, t]) => (
            <li key={t} className="fajr-panel fajr-promise">
              <span aria-hidden><I size={22} /></span>
              {t}
            </li>
          ))}
        </ul>

        <InstallButton />

        <Faq />

        <SupervisorLink />

        <CreditLine />
      </main>
      {sheets}
    </div>
  )
}

/* <details> ظاهرة في HTML المولَّد، فيكتب منها entry-server بيانات FAQPage */
const FAQ = [
  ['أين يُحفظ تقدّم طفلي؟', 'في متصفح جوالك فقط، بلا تسجيل ولا تطبيق. تغلق الصفحة وتعود إليها غداً من المتصفح نفسه فتجد اللوحة كما تركتها.'],
  ['فاته يوم، هل يبدأ من الصفر؟', 'لا. الأداة تعدّ الأيام المنجزة من أيام المدة، واليوم الفائت لا يمحو ما قبله. وإن وعدتموه بهدية وفاته يوم، ظهر لكم عند انتهاء المدة زرٌّ لفتحها.'],
  ['كيف أنقل اللوحة إلى جوال آخر؟', 'اضغط «احفظ تقدّمك على واتساب» وأرسل الرابط لنفسك، ثم افتحه في الجوال الآخر. من يملك الرابط يرى الأسماء والأيام، فأرسله لأهل بيتك فقط.'],
  ['هل يُستعمل جوال واحد لأكثر من طفل؟', 'نعم. أضف كل طفل بزر «طفل آخر»، ولكل منهم لوحته، وتتنقل بينها بضغطة على اسمه.'],
]

function Faq() {
  return (
    <section aria-labelledby="fajr-faq" className="fajr-panel fajr-faq">
      <h3 id="fajr-faq" className="fajr-sec-title">أسئلة الأهل</h3>
      {FAQ.map(([q, a]) => (
        <details key={q} className="group">
          <summary>
            {q}
            <ChevronDown size={18} className="shrink-0 transition-transform group-open:rotate-180" color="#F1CC7C" />
          </summary>
          <p>{a}</p>
        </details>
      ))}
    </section>
  )
}

function CreditLine() {
  return (
    <footer className="fajr-credit">
      <a href={TOOL_CREDIT_URL} className="fajr-credit-by">
        {TOOL_CREDIT_LEAD} <span dir="ltr">{TOOL_CREDIT_LINK}</span>
      </a>
    </footer>
  )
}

const TABS = [['today', Sunrise, 'اليوم'], ['days', CalendarDays, 'الأيام'], ['prizes', Award, 'جوائزي'], ['save', CloudUpload, 'الحفظ']]

/* شريط التنقّل السفلي: أربعة أقسام في منطقة الإبهام، وفوق مساحة الأمان أسفل الشاشة */
function TabBar({ tab, onTab }) {
  return (
    <nav aria-label="أقسام التحدي" className="fajr-tabs">
      {TABS.map(([k, I, t]) => (
        <button key={k} type="button" onClick={() => onTab(k)} aria-current={tab === k ? 'page' : undefined} className="fajr-tab">
          <span className="fajr-tab-ico"><I size={23} strokeWidth={tab === k ? 2.3 : 1.9} /></span>
          <span>{t}</span>
        </button>
      ))}
    </nav>
  )
}
