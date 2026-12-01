import { useEffect, useRef, useState } from 'react'
import { Check, Undo2, CalendarOff, MessageCircle, ChevronDown, CloudUpload, Send } from 'lucide-react'
import Sheet from '../Sheet.jsx'
import DayNav from './DayNav.jsx'
import { btn, gold, soft, primary } from '../ui.js'
import {
  liveGroups, liveKids, dayStatus, presentSet, setPresent, markAll, setOff, setNobody, unresolvedDays, canRecord, defaultDate, endDate, standing,
} from '../../../../tools/fajr/masjid/core.js'
import { searchKids } from '../../../../tools/fajr/masjid/names.js'
import { dayReport, waLink } from '../../../../tools/fajr/masjid/report.js'
import { weekday, formatNumeric, WEEKDAYS_AR } from '../../../../tools/quran/dates.js'
import { changeCampaign, setMasjid, unsavedDates } from './store.js'
import { sendCampaign, sendReportLink, shareLongReport, SENT_TEXT } from './share.js'

const SETTLE = 900 // بعد هذا السكون ينتقل من سُجّلوا إلى «حضروا»، فلا تتحرك القائمة تحت الإصبع
const UNDO = 5000

/* «التفقّد»: للمشرف، ولمن يتفقّد وحده (solo) فلا مدير يرسل إليه */
export default function RollCall({ solo, campaign, today, date, ended, chosen, onDate, groupId, backupAt, onManage }) {
  const groups = liveGroups(campaign)
  const group = groups.find((g) => g.id === groupId) || groups[0]
  const [query, setQuery] = useState('')
  const [numeric, setNumeric] = useState(true)
  const [recent, setRecent] = useState(() => new Set())
  const [last, setLast] = useState(null) // آخر ضغطة، للتراجع
  const [showPresent, setShowPresent] = useState(false)
  const [confirmOff, setConfirmOff] = useState(false)
  const [confirmAll, setConfirmAll] = useState(false)
  const [confirmNone, setConfirmNone] = useState(false)
  const [review, setReview] = useState(false) // بعد «الكل حاضر»: القائمة كلها ظاهرة لإزالة الغائبين
  const [summary, setSummary] = useState(false) // نافذة «ملخص الحضور»
  const [picking, setPicking] = useState(false) // نافذة اختيار المجموعة
  const [daysOpen, setDaysOpen] = useState(false) // نافذة اختيار اليوم
  const [sent, setSent] = useState('')
  const input = useRef(null)
  const settle = useRef(0)
  const forget = useRef(0)

  useEffect(() => () => { clearTimeout(settle.current); clearTimeout(forget.current) }, [])

  /* يومٌ آخر أو مجموعة أخرى (أو إغلاق التعديل بعد انتهاء الحملة): لا بحث عالق ولا «تراجع» يخصّ غيرها */
  const scope = `${group?.id}|${date}|${ended && !chosen}`
  const [seen, setSeen] = useState(scope)
  if (seen !== scope) {
    setSeen(scope)
    setQuery('')
    setRecent(new Set())
    setLast(null)
    setShowPresent(false)
    setReview(false)
    setSent('')
  }

  if (!group) {
    return (
      <div className="fajr-panel text-center space-y-3">
        <p className="fm-title">لا مجموعة على هذا الجهاز</p>
        <p className="fajr-sheet-text">{solo ? 'أضف مجموعتك من «الإعداد».' : 'استلم ملف مجموعتك من «الإعداد»: «استلام ملف من المدير».'}</p>
        <button type="button" onClick={() => onManage()} className={`${btn} w-full`} style={gold}>{solo ? 'أضف مجموعة' : 'افتح الإعداد'}</button>
      </div>
    )
  }

  const kids = liveKids(group)
  const status = dayStatus(group, date)
  const present = presentSet(group, date)
  const count = kids.filter((k) => present.has(k.id)).length
  const open = canRecord(campaign, date, today)
  const closed = ended && !chosen // انتهت الحملة ولم يُختر يوم
  const searching = !!query.trim()
  const found = searching ? searchKids(kids, query) : null
  const waiting = review ? kids : kids.filter((k) => !present.has(k.id) || recent.has(k.id))
  const arrived = review ? [] : kids.filter((k) => present.has(k.id) && !recent.has(k.id))
  const missed = unresolvedDays(campaign, group, today).filter((d) => closed || d !== date)
  const home = defaultDate(campaign, today)
  const unsaved = unsavedDates(campaign, backupAt)
  const recorded = !closed && open && kids.length > 0 && status !== 'none'
  /* للمشرف زر إرسال واحد: تحت القائمة بعد التسجيل، وفي التنبيه قبله. ومن يتفقّد وحده لا زر
     للملف تحت قائمته، فتذكيره بالنسخة يبقى. وبعد انتهاء الحملة زر المشرف في بطاقتها */
  const remind = unsaved >= 3 && (solo || (!recorded && !closed))
  const totals = summary ? standing(campaign, group) : null
  const message = recorded ? dayReport(campaign, group, date) : ''

  function toggle(kid, on) {
    changeCampaign((c) => setPresent(c, group.id, kid.id, date, on))
    clearTimeout(settle.current)
    setRecent((r) => {
      const next = new Set(r)
      if (on) next.add(kid.id)
      else next.delete(kid.id)
      return next
    })
    settle.current = setTimeout(() => setRecent(new Set()), SETTLE)
    clearTimeout(forget.current)
    setLast({ kid, on })
    forget.current = setTimeout(() => setLast(null), UNDO)
    if (on) navigator.vibrate?.(30)
    if (searching) {
      setQuery('')
      input.current?.focus()
    }
  }

  /* من يتفقّد وحده يحفظ نسخة لنفسه (ملف). والمشرف يرسل للمدير رابطاً يضغطه فيُدمج تفقّده */
  const send = async () => setSent(SENT_TEXT[await (solo ? sendCampaign(campaign) : sendReportLink(campaign))])

  function undo() {
    const { kid, on } = last
    changeCampaign((c) => setPresent(c, group.id, kid.id, date, !on))
    setRecent((r) => { const next = new Set(r); next.delete(kid.id); return next })
    setLast(null)
  }

  function everyone() {
    changeCampaign((c) => markAll(c, group.id, date))
    clearTimeout(settle.current)
    setRecent(new Set())
    setLast(null)
    setQuery('')
    setReview(true)
    setConfirmAll(false)
  }

  /* زر الإدخال في لوحة المفاتيح: يسجّل المطابق الأول إن كان رقمه تماماً أو كان الوحيد، ولا يلغي أحداً */
  function enter(e) {
    e.preventDefault()
    const first = found?.[0]
    if (!first || present.has(first.id)) return
    const exact = String(first.n) === query.trim()
    if (exact || found.length === 1) toggle(first, true)
  }

  const row = (k) => {
    const on = present.has(k.id)
    return (
      <li key={k.id}>
        <button type="button" aria-pressed={on} onClick={() => toggle(k, !on)}
          onMouseDown={(e) => { if (searching) e.preventDefault() }}
          className={`fm-kid${on ? ' is-on' : ''}`}>
          <span className="fm-num">{k.n}</span>
          <span className="fm-kid-name">{k.name}</span>
          <span className="fm-mark" aria-hidden>{on && <Check size={20} strokeWidth={3.5} />}</span>
        </button>
      </li>
    )
  }

  return (
    <>
      {/* فوق الأسماء: المجموعة واليوم، ثم البحث، ثم العدّاد. ما عداها تحت القائمة أو في «الإعداد» */}
      <div className="fm-pick">
        {groups.length > 1 ? (
          <button type="button" onClick={() => setPicking(true)} aria-haspopup="dialog" className="fm-pick-btn is-group">
            <span className="fm-pick-text" aria-live="polite"><span className="sr-only">المجموعة: </span>{group.name}</span>
            <ChevronDown size={17} aria-hidden className="shrink-0" />
          </button>
        ) : (
          <p className="fm-pick-name"><span className="fm-pick-text"><span className="sr-only">المجموعة: </span>{group.name}</span></p>
        )}
        <DayNav campaign={campaign} group={group} today={today} date={date} onDate={onDate} missed={missed}
          open={daysOpen} onOpen={setDaysOpen} ended={ended} closed={closed} />
      </div>

      {!closed && (ended || date !== home) && (
        <div className="fm-banner">
          <p className="flex-1">{ended ? 'تعدّل بعد انتهاء الحملة' : 'يوم سابق'}: {WEEKDAYS_AR[weekday(date)]} {formatNumeric(date)}</p>
          <button type="button" onClick={() => onDate(null)} className="fm-banner-btn">{ended ? 'تم' : home === today ? 'عد إلى اليوم' : 'عد إلى آخر يوم'}</button>
        </div>
      )}

      {closed ? (
        <div className="fajr-panel text-center space-y-3">
          <p className="fm-title">انتهت الحملة</p>
          <p className="fajr-sheet-text">آخر فجر فيها {formatNumeric(endDate(campaign))}. لا يُسجَّل شيء الآن إلا في يوم تختاره بنفسك.</p>
          {missed.length > 0 && kids.length > 0 && <p className="fajr-hint">أيام لم تُسجَّل في «{group.name}»: {missed.length}</p>}
          {solo
            ? <button type="button" onClick={() => onManage()} className={`${btn} w-full`} style={gold}>الشهادات في «الإعداد»</button>
            : <button type="button" onClick={send} className={`${btn} w-full`} style={gold}><Send size={17} className="shrink-0" /> أرسل الحضور للمدير</button>}
          <button type="button" onClick={() => setDaysOpen(true)} className={`${btn} w-full`} style={soft}>عدّل يوماً</button>
        </div>
      ) : !open ? (
        <div className="fajr-panel text-center">
          <p className="fm-title">تبدأ الحملة يوم {formatNumeric(campaign.start)}</p>
          <p className="fajr-sheet-text mt-1">جهّز المجموعات والأسماء الآن، ويُفتح التفقّد في أول فجر.</p>
        </div>
      ) : !kids.length ? (
        <div className="fajr-panel text-center space-y-3">
          <p className="fm-title">لا أسماء في «{group.name}» بعد</p>
          <button type="button" onClick={() => onManage(group.id)} className={`${btn} w-full`} style={gold}>الصق الأسماء</button>
        </div>
      ) : status === 'off' ? (
        <div className="fajr-panel text-center space-y-3">
          <CalendarOff size={34} className="mx-auto" color="#F1CC7C" />
          <p className="fm-title">معلَّم: لم يُعقد تفقّد</p>
          <p className="fajr-sheet-text">لا يُحسب هذا اليوم لأطفال «{group.name}» ولا عليهم.</p>
          <button type="button" onClick={() => changeCampaign((c) => setOff(c, group.id, date, false))} className={`${btn} w-full`} style={soft}>ألغِ العلامة وسجّل التفقّد</button>
        </div>
      ) : (
        <>
          <form className="fm-search" onSubmit={enter} role="search">
            <input ref={input} value={query} onChange={(e) => setQuery(e.target.value)} type="search" enterKeyHint="done" autoComplete="off"
              inputMode={numeric ? 'numeric' : 'text'} placeholder={numeric ? 'ابحث برقم الطفل' : 'ابحث بأول اسمه'} aria-label="ابحث برقم الطفل أو اسمه" />
            <button type="button" onClick={() => { setNumeric((v) => !v); setQuery(''); input.current?.focus() }} aria-label={numeric ? 'بالاسم' : 'بالرقم'} className="fm-kbd">
              {numeric ? 'أ ب' : '123'}
            </button>
          </form>

          <div className="fm-tally">
            <p aria-live="polite">حضر <b>{count}</b> من {kids.length}</p>
            {/* ما دام لا حاضر فلا معنى للشريط، ومكانه «لم يحضر أحد» */}
            {count === 0 && status === 'none' && !review
              ? <button type="button" onClick={() => setConfirmNone(true)} className="fm-all ms-auto">لم يحضر أحد</button>
              : <div className="fajr-meter" aria-hidden><i style={{ width: `${(count / kids.length) * 100}%` }} /></div>}
            {count < kids.length && !review && (
              <button type="button" onClick={() => setConfirmAll(true)} className="fm-all">الكل حاضر</button>
            )}
          </div>

          {status === 'on' && count === 0 && (
            <div className="fm-banner">
              <p className="flex-1">سُجّل: لم يحضر أحد.</p>
              <button type="button" onClick={() => changeCampaign((c) => setNobody(c, group.id, date, false))} className="fm-banner-btn">ألغِ</button>
            </div>
          )}

          {review && (
            <div className="fm-banner">
              <p className="flex-1">أزل العلامة عمّن غاب.</p>
              <button type="button" onClick={() => { setReview(false); setShowPresent(false) }} className="fm-banner-btn">تم</button>
            </div>
          )}

          {searching ? (
            found.length ? <ul className="fm-list">{found.slice(0, 30).map(row)}</ul> : <p className="fajr-note">لا طفل بهذا في «{group.name}».</p>
          ) : (
            <>
              {waiting.length ? <ul className="fm-list">{waiting.map(row)}</ul> : <p className="fm-all-in">ما شاء الله، حضروا كلهم.</p>}
              {arrived.length > 0 && (
                <section>
                  <button type="button" onClick={() => setShowPresent((v) => !v)} aria-expanded={showPresent} className="fm-section">
                    <span>حضروا ({arrived.length})</span>
                    <ChevronDown size={18} className={showPresent ? 'rotate-180' : ''} />
                  </button>
                  {showPresent && <ul className="fm-list mt-2">{arrived.map(row)}</ul>}
                </section>
              )}
            </>
          )}
        </>
      )}

      {/* تحت الأسماء صفّان لا أكثر: زرّا ما بعد التسجيل متجاورين، ثم روابط خفيفة.
          وقبل التسجيل يحلّ تذكير الإرسال محلّ الزرّين */}
      <div className="fm-actions">
        {remind && (
          <div className="fm-banner">
            <CloudUpload size={20} className="shrink-0" />
            <p className="flex-1">{solo ? 'أيام بلا نسخة احتياطية' : 'أيام لم تُرسل للمدير'}: {unsaved}</p>
            <button type="button" onClick={send} className="fm-banner-btn">{solo ? 'احفظ نسخة' : 'أرسل للمدير'}</button>
          </div>
        )}
        {recorded && (
          <div className={solo ? '' : 'grid grid-cols-2 gap-2'}>
            {!solo && (
              <button type="button" onClick={send} className={`${btn} fm-act w-full`} style={gold}><Send size={16} className="shrink-0" /> أرسل للمدير</button>
            )}
            {/* زر ذهبي واحد: للمشرف ملف المدير، ولمن يتفقّد وحده الرسالة */}
            <a href={waLink(message)} target="_blank" rel="noopener noreferrer" onClick={(e) => shareLongReport(e, message)}
              className={`${btn} fm-act w-full`} style={solo ? gold : soft}>
              <MessageCircle size={16} className="shrink-0" /> رسالة واتساب
            </a>
          </div>
        )}
        {sent && <p role="status" className="fajr-note">{sent}</p>}

        <div className="fm-links">
          {kids.length > 0 && <button type="button" onClick={() => setSummary(true)}>ملخص الحضور</button>}
          {!closed && open && kids.length > 0 && status !== 'off' && <button type="button" onClick={() => setConfirmOff(true)}>لم يُعقد تفقّد</button>}
        </div>
      </div>

      {last && (
        <div className="fm-toast" role="status">
          <p>{last.on ? 'حضر' : 'أُلغي حضور'}: <b>{last.kid.name}</b> ({last.kid.n})</p>
          <button type="button" onClick={undo}><Undo2 size={16} /> تراجع</button>
        </div>
      )}

      {picking && (
        <Sheet title="المجموعة" onClose={() => setPicking(false)}>
          <ul className="fm-rows">
            {groups.map((g) => {
              const done = dayStatus(g, date)
              return (
                <li key={g.id}>
                  <button type="button" aria-current={g.id === group.id ? 'true' : undefined} className="fm-pickrow"
                    onClick={() => { setMasjid((s) => ({ ...s, group: g.id })); setPicking(false); window.scrollTo({ top: 0 }) }}>
                    <span className="min-w-0 flex-1"><b>{g.name}</b></span>
                    {done !== 'none' && <span className={`fm-tag ${done === 'on' ? 'is-hero' : 'is-out'}`}>{done === 'on' ? 'سُجّل' : 'لم يُعقد'}</span>}
                  </button>
                </li>
              )
            })}
          </ul>
        </Sheet>
      )}

      {totals && (
        <Sheet title="ملخص الحضور" onClose={() => setSummary(false)}>
          <p className="fm-sub">{group.name} · أيام مسجّلة: {totals.held}</p>
          <ul className="fm-rows">
            {totals.rows.map((r) => (
              <li key={r.kid.id}>
                <span className="fm-num !w-8 !h-8 !text-[13px]">{r.kid.n}</span>
                <b className="min-w-0 flex-1 break-words">{r.kid.name}</b>
                <span className="fm-sub shrink-0">حضر {r.present} · غاب {r.absent}</span>
              </li>
            ))}
          </ul>
        </Sheet>
      )}

      {confirmAll && (
        <Sheet title="الكل حاضر؟" onClose={() => setConfirmAll(false)}>
          <p className="fajr-sheet-text">يُعلَّم أطفال «{group.name}» كلهم ({kids.length}) حاضرين. بعدها أزل العلامة عمّن غاب.</p>
          <button type="button" onClick={everyone} className={`${btn} w-full mt-4`} style={gold}>نعم، علّمهم</button>
          <button type="button" onClick={() => setConfirmAll(false)} className={`${btn} w-full mt-2`} style={soft}>إلغاء</button>
        </Sheet>
      )}

      {confirmNone && (
        <Sheet title="لم يحضر أحد؟" onClose={() => setConfirmNone(false)}>
          <p className="fajr-sheet-text">يُسجَّل اليوم، ويُحسب غياباً على أطفال «{group.name}» كلهم ({kids.length}). وإن لم يحصل تفقّد أصلاً فاختر «لم يُعقد تفقّد».</p>
          <button type="button" onClick={() => { changeCampaign((c) => setNobody(c, group.id, date, true)); setLast(null); setQuery(''); setConfirmNone(false) }} className={`${btn} w-full mt-4`} style={gold}>نعم، سجّله</button>
          <button type="button" onClick={() => setConfirmNone(false)} className={`${btn} w-full mt-2`} style={soft}>إلغاء</button>
        </Sheet>
      )}

      {confirmOff && (
        <Sheet title="لم يُعقد تفقّد في هذا اليوم؟" onClose={() => setConfirmOff(false)}>
          <p className="fajr-sheet-text">لا يُحسب اليوم لأطفال «{group.name}» ولا عليهم، وينقص المطلوب للبطل بيوم.{count > 0 && ` ويُمحى ما سُجّل فيه (${count}).`}</p>
          <button type="button" onClick={() => { changeCampaign((c) => setOff(c, group.id, date, true)); setLast(null); setConfirmOff(false) }} className={`${btn} w-full mt-4`} style={primary}>نعم، علّمه</button>
          <button type="button" onClick={() => setConfirmOff(false)} className={`${btn} w-full mt-2`} style={soft}>إلغاء</button>
        </Sheet>
      )}
    </>
  )
}
