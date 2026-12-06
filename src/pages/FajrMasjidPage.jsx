import { useEffect, useRef, useState } from 'react'
import { ClipboardCheck, ChartColumn, Settings2, CheckCircle2, RefreshCw } from 'lucide-react'
import PageMeta from '../components/layout/PageMeta'
import Start from '../components/tools/fajr/masjid/Start.jsx'
import RollCall from '../components/tools/fajr/masjid/RollCall.jsx'
import Results from '../components/tools/fajr/masjid/Results.jsx'
import Manage from '../components/tools/fajr/masjid/Manage.jsx'
import ImportSheet from '../components/tools/fajr/masjid/ImportSheet.jsx'
import { InstallBar } from '../components/tools/fajr/masjid/InstallCard.jsx'
import { OfflineNote } from '../components/tools/fajr/masjid/OfflineCard.jsx'
import { useMasjid, setMasjid } from '../components/tools/fajr/masjid/store.js'
import { useOffline } from '../components/tools/fajr/masjid/useOffline.js'
import { useLiveToday, useEnv } from '../components/tools/fajr/store.js'
import { readLinks, brokenLink } from '../tools/fajr/masjid/link.js'
import { fileRole } from '../tools/fajr/masjid/file.js'
import { createCampaign, addGroup, liveGroups, defaultDate, canRecord, endDate } from '../tools/fajr/masjid/core.js'
import { applyFajrHead } from '../tools/fajr/install.js'
import { SITE } from '../config/seo'

/* «رجال الفجر للمساجد» (ihkaam.app/fajr/masjid): تفقّد فجر لمجموعات الأطفال، يعمل بلا نت،
   وبياناته في المتصفح وحده. ملفات ثابتة: لا دالة ولا طلب إلى Supabase. */

/* التبويب يبقى كما كان عند العودة من أداة الشهادات (تنقّل داخل الموقع) */
let lastTab = '' // '' أول تبويبات الدور

export default function FajrMasjidPage() {
  const state = useMasjid()
  const today = useLiveToday()
  const env = useEnv()
  const offline = useOffline()
  const ready = !!(state && today)
  const campaign = ready ? state.campaign : null
  const manager = state?.role === 'manager'

  const [tab, setTab] = useState(() => lastTab)
  const [picked, setPicked] = useState(null) // يوم اختاره المستخدم، وnull = تابِع اليوم
  const [openGroup, setOpenGroup] = useState('')
  const [incoming, setIncoming] = useState(null) // ملفات تنتظر المعاينة
  const [notice, setNotice] = useState('')

  useEffect(() => applyFajrHead('masjid'), [])
  useEffect(() => { window.scrollTo(0, 0) }, [])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 4500)
    return () => clearTimeout(timer)
  }, [notice])

  const go = (next) => { lastTab = next; setTab(next); window.scrollTo(0, 0) }
  /* لكل دور تبويباته: ما ليس منها (بعد تبديل الدور أو استرجاع نسخة) يعود إلى أولها */
  const tabs = manager ? MANAGER_TABS : ROLL_TABS
  const current = tabs.some(([key]) => key === tab) ? tab : tabs[0][0]
  /* المجموعة التي يتفقّدها المشرف أو من يتفقّد وحده، تظهر في الترويسة. والمدير يرى المجموعات كلها */
  const groups = campaign && !manager ? liveGroups(campaign) : []
  const group = groups.find((g) => g.id === state?.group) || groups[0]

  const chosen = !!(campaign && picked && canRecord(campaign, picked, today))
  const date = campaign ? (chosen ? picked : defaultDate(campaign, today)) : null
  /* بعد آخر أيامها لا يُسجَّل شيء ما لم يُختر يومٌ صراحة */
  const ended = !!campaign && today > endDate(campaign)

  /* من يتفقّد وحده تُنشأ له مجموعته وتُفتح ليلصق أسماءها */
  function create(values, role = 'manager') {
    let next = createCampaign(values)
    let group = null
    if (role === 'solo') ({ campaign: next, id: group } = addGroup(next, { name: SOLO_GROUP }))
    setMasjid((s) => ({ ...s, campaign: next, group, backupAt: 0, role }))
    setOpenGroup(group || '')
    go('setup')
  }

  const importFiles = (files, intent) => setIncoming({ files, intent, key: Date.now(), fresh: !campaign })

  /* رابط من واتساب (#g=…): يُفتح كأنه ملف اختاره المستخدم، بعد أن يُحمَّل ما على الجهاز. يُزال من
     العنوان فلا يُستلم ثانية عند إعادة التحميل. والأداة قد تكون مفتوحة أصلاً (أيقونة مثبَّتة): فيتغيّر
     الجزء # بلا إعادة تحميل، فيُسمع الحدث أيضاً */
  const take = useRef(null)
  useEffect(() => {
    take.current = () => {
      const hash = window.location.hash
      if (!hash.startsWith('#g=')) return
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
      readLinks(hash).then(([link = { error: brokenLink(hash.length - 4) }]) => {
        const { text, error } = link
        importFiles([{ name: 'رابط من واتساب', text, error }], text && fileRole(text) === 'supervisor' ? 'supervisor' : undefined)
      })
    }
  })
  useEffect(() => {
    if (!ready) return undefined
    const run = () => take.current?.()
    run()
    window.addEventListener('hashchange', run)
    return () => window.removeEventListener('hashchange', run)
  }, [ready])

  const alerts = state?.corrupt
    ? 'تعذّرت قراءة ما حُفظ سابقاً على هذا الجهاز، وحُفظت نسخة منه جانباً. استعد آخر نسخة حفظتها.'
    : state?.failed
      ? 'هذا المتصفح لا يحفظ البيانات (قد يكون وضع التصفح الخاص أو امتلأ التخزين). لا تعتمد عليه، وافتح الصفحة في متصفح عادي.'
      : env?.app
        ? `أنت داخل متصفح ${env.app}، وقد لا يحفظ ما تسجّله. افتح الصفحة من ⋮ ثم «فتح في المتصفح».`
        : ''

  return (
    <div dir="rtl" className={campaign ? 'fm-app' : 'fajr-start fm-start'}>
      <PageMeta
        title="رجال الفجر للمساجد: تفقّد وشهادات"
        description="أداة مجانية لمشرفي المساجد: تفقّد أطفال صلاة الفجر بالمجموعات ولو انقطع النت، وتقرير يومي لواتساب، وشهادات تقدير للملتزمين في نهاية التحدي."
        image={`${SITE.origin}/og/tools/fajr.jpg`}
      />
      {alerts && <p role="alert" className="fm-alert">{alerts}</p>}
      {offline.update && (
        <button type="button" onClick={offline.update} className="fm-update"><RefreshCw size={17} /> نسخة أحدث من الأداة جاهزة. اضغط للتحديث</button>
      )}

      {campaign ? (
        <>
          <InstallBar />
          {/* التفقّد بلا ترويسة، لتبدأ الأسماء أعلى ما يمكن. واسم المسجد والدور وعلامة «تعمل بلا نت»
              في أعلى بقية التبويبات، ولا يظهر هنا إلا تنبيه إن لم تجهز للعمل بلا نت */}
          {current === 'roll' ? (
            <>
              <h1 className="sr-only">{campaign.name}</h1>
              <OfflineNote status={offline.status} onClick={() => { setOpenGroup(''); go('setup') }} />
            </>
          ) : (
            <header className="fm-top">
              <div className="min-w-0">
                <h1 className="fm-campaign">{campaign.name}</h1>
                <p className="fm-meta">
                  <span>{ROLE_LABEL[state.role]}</span>
                  {ended && <span className="fm-ended">انتهت الحملة</span>}
                  {offline.status === 'ready' && <span className="fm-ready"><CheckCircle2 size={13} /> تعمل بلا نت</span>}
                </p>
              </div>
              {group && (
                <p className="fm-current" aria-live="polite"><span className="sr-only">المجموعة الحالية: </span>{group.name}</p>
              )}
            </header>
          )}

          <main className={current === 'roll' ? 'fm-main is-roll' : 'fm-main'}>
            {current === 'roll' && <RollCall solo={state.role === 'solo'} campaign={campaign} today={today} date={date} ended={ended} chosen={chosen} onDate={setPicked} groupId={state.group} backupAt={state.backupAt} onManage={(id) => { setOpenGroup(id || ''); go('setup') }} />}
            {current === 'results' && <Results campaign={campaign} onFiles={importFiles} />}
            {current === 'setup' && <Manage role={state.role} campaign={campaign} today={today} backupAt={state.backupAt} offline={offline} openGroup={openGroup} onOpenGroup={setOpenGroup} onFiles={importFiles} onNotice={setNotice} />}
          </main>

          <nav aria-label="أقسام الأداة" className="fajr-tabs fm-tabs">
            {tabs.map(([key, Icon, label]) => (
              <button key={key} type="button" onClick={() => { setOpenGroup(''); go(key) }} aria-current={current === key ? 'page' : undefined} className="fajr-tab">
                <span className="fajr-tab-ico"><Icon size={22} strokeWidth={current === key ? 2.3 : 1.9} /></span>
                <span>{label}</span>
              </button>
            ))}
          </nav>
        </>
      ) : (
        <Start ready={ready} today={today || ''} onCreate={create} onFiles={importFiles} />
      )}

      {notice && <p role="status" className="fm-toast"><span>{notice}</span></p>}
      {incoming && ready && (
        <ImportSheet key={incoming.key} files={incoming.files} intent={incoming.intent} role={state.role} campaign={campaign} onClose={() => setIncoming(null)} onDone={(msg) => { if (incoming.fresh) go(''); setIncoming(null); setNotice(msg) }} />
      )}
    </div>
  )
}

/* المدير يستلم ويرى النتائج، ولا يتفقّد. والتفقّد للمشرف ولمن يتفقّد وحده */
const MANAGER_TABS = [['results', ChartColumn, 'النتائج'], ['setup', Settings2, 'الإعداد']]
const ROLL_TABS = [['roll', ClipboardCheck, 'التفقّد'], ['setup', Settings2, 'الإعداد']]
const ROLE_LABEL = { manager: 'مدير الحملة', supervisor: 'مشرف مجموعة', solo: 'أتفقّد وحدي' }
const SOLO_GROUP = 'الأطفال'
