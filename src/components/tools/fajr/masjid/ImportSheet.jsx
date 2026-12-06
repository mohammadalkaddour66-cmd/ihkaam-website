import { useState } from 'react'
import { Check } from 'lucide-react'
import Sheet from '../Sheet.jsx'
import { btn, gold, soft, chip } from '../ui.js'
import { decodeFile, fileRole } from '../../../../tools/fajr/masjid/file.js'
import { mergeMany, deletedInFiles, restoreDeleted, isForeign, liveGroups, liveKids } from '../../../../tools/fajr/masjid/core.js'
import { formatNumeric } from '../../../../tools/quran/dates.js'
import { setMasjid, unsavedDates } from './store.js'
import { sendCampaign } from './share.js'

const describe = (v) => (v.s === 'off' ? 'لم يُعقد' : v.s === 'on' ? `حضر ${v.count}` : 'لم يُسجَّل')

const NOT_GROUP = 'هذا ليس ملف مجموعة، بل نسخة احتياطية كاملة. اطلب من مدير الحملة: «الإعداد» ← «المجموعات» ← اسم مجموعتك ← «أرسل المجموعة لمشرفها».'

/* groupOnly: جهاز مشرف، فلا يُقبل إلا ملف مجموعة أو نسخة مشرف */
function read({ name, text, error }, groupOnly) {
  if (error) return { name, error } // رابط ملصوق تعذّر فكّه
  try {
    const incoming = decodeFile(text)
    if (groupOnly && fileRole(text) !== 'supervisor') return { name, error: NOT_GROUP, wrong: true }
    return { name, text, incoming }
  } catch (e) {
    return { name, error: e.message }
  }
}

/* معاينة الملف (أو الملفات معاً) قبل التطبيق: لا شيء يتغيّر على الجهاز إلا بعد الموافقة. وفي
   الدفعة، التالف يُذكر باسمه ولا يُفشل السليم، وملف حملة أخرى لا يُضمّ إلا باختيار.
   role دور هذا الجهاز، وintent الدور المختار في شاشة البداية */
export default function ImportSheet({ files, campaign, role, intent, onClose, onDone }) {
  const [results] = useState(() => files.map((f) => read(f, (campaign ? role : intent) === 'supervisor')))
  /* '' بلا اختيار بعد · 'add' ضمّ مجموعات حملة أخرى · 'replace' استبدال */
  const [choice, setChoice] = useState('')
  const [back, setBack] = useState(() => new Set()) // محذوفات اختار المستخدم إعادتها. لا شيء محدَّد ابتداءً
  const batch = results.length > 1
  const good = results.filter((r) => r.incoming)
  const bad = results.filter((r) => r.error)

  if (!good.length) {
    return (
      <Sheet title={bad.every((r) => r.wrong) ? 'هذا ليس ملف مجموعة' : batch ? 'تعذّرت قراءة الملفات' : 'تعذّرت قراءة الملف'} onClose={onClose}>
        {batch
          ? <ul className="space-y-1.5 fajr-sheet-text">{bad.map((r, i) => <li key={i} className="break-words"><b>{r.name}</b>: {r.error}</li>)}</ul>
          : <p className="fajr-sheet-text">{bad[0].error}</p>}
        <button type="button" onClick={onClose} className={`${btn} w-full mt-4`} style={gold}>حسناً</button>
      </Sheet>
    )
  }

  const { incoming, text } = good[0] // للملف المنفرد: الاستلام والاستبدال
  const groups = liveGroups(incoming)
  const list = (
    <ul className="space-y-2">
      {groups.map((g) => (
        <li key={g.id} className="flex items-center justify-between gap-3 rounded-2xl px-4 py-3" style={chip}>
          <b className="text-[15.5px] text-[#FBF3E0] break-words min-w-0">{g.name}</b>
          <span className="text-[13px] font-bold shrink-0">{liveKids(g).length} طفلاً · {Object.values(g.days).filter((r) => r.s !== 'none').length} يوماً</span>
        </li>
      ))}
    </ul>
  )

  function replace() {
    setMasjid((s) => ({ ...s, campaign: incoming, group: liveGroups(incoming)[0]?.id ?? null, backupAt: Date.now(), role: fileRole(text) }))
    onDone(`استُلمت حملة «${incoming.name}».`)
  }

  const unread = bad.length > 0 && (
    <div role="alert" className="fm-warn mt-3">
      <p>لم تُقرأ هذه الملفات، ولا يمنع ذلك تطبيق السليم:</p>
      <ul>{bad.map((r, i) => <li key={i} className="break-words"><b>{r.name}</b>: {r.error}</li>)}</ul>
    </div>
  )

  if (!campaign || (!batch && choice === 'replace')) {
    return (
      <Sheet title={campaign ? 'استبدال حملتي بهذا الملف؟' : `حملة «${incoming.name}»`} onClose={onClose}>
        {list}
        {unread}
        {!campaign && fileRole(text) === 'manager' && (
          <p className="fm-warn mt-3">هذه نسخة المدير الاحتياطية، وتُفتح بدور «مدير الحملة» بلا شاشة تفقّد. إن كنت مشرفاً فلا تستلمها، واطلب ملف مجموعتك.</p>
        )}
        {campaign ? (
          <>
            <p className="fajr-sheet-text mt-3">تُحذف حملة «{campaign.name}» من هذا الجهاز بكل ما سُجّل فيها. احفظ نسخة منها أولاً.</p>
            <button type="button" onClick={() => sendCampaign(campaign)} className={`${btn} w-full mt-3`} style={gold}>احفظ نسخة من حملتي</button>
            <button type="button" onClick={replace} className={`${btn} w-full mt-2`} style={{ background: '#9B3B23', color: '#fff' }}>استبدلها</button>
            <button type="button" onClick={onClose} className={`${btn} w-full mt-2`} style={soft}>إلغاء</button>
          </>
        ) : (
          <button type="button" onClick={replace} className={`${btn} w-full mt-4`} style={gold}>استلمها على هذا الجهاز</button>
        )}
      </Sheet>
    )
  }

  if (!batch && isForeign(campaign, incoming) && choice !== 'add') {
    return (
      <Sheet title="ملف من حملة أخرى" onClose={onClose}>
        <p className="fajr-sheet-text mb-3">هذا الملف من حملة «{incoming.name}»، وعلى جهازك حملة «{campaign.name}».</p>
        {list}
        <button type="button" onClick={() => setChoice('add')} className={`${btn} w-full mt-4`} style={gold}>أضف مجموعاته إلى حملتي</button>
        {incoming.start !== campaign.start && <p className="fajr-hint">تنبيه: بداية حملته {formatNumeric(incoming.start)} وبداية حملتك {formatNumeric(campaign.start)}. تبقى مواعيد حملتك.</p>}
        <button type="button" onClick={() => setChoice('replace')} className={`${btn} w-full mt-2`} style={soft}>استبدل حملتي به</button>
        <button type="button" onClick={onClose} className={`${btn} w-full mt-2`} style={soft}>إلغاء</button>
      </Sheet>
    )
  }

  const foreign = batch ? good.filter((r) => isForeign(campaign, r.incoming)) : []
  const incomings = good.filter((r) => choice === 'add' || !foreign.includes(r)).map((r) => r.incoming)
  const { campaign: merged, summary, groups: touched, changed } = mergeMany(campaign, incomings)
  const lines = [
    batch && `الملفات المقروءة: ${good.length} من ${results.length}.`,
    batch && `المجموعات التي فيها جديد: ${touched}.`,
    summary.settings && 'تتحدّث إعدادات الحملة (الاسم أو المواعيد أو الشرط).',
    summary.newGroups.length && `مجموعات جديدة: ${summary.newGroups.join('، ')}.`,
    summary.newKids && `أطفال جدد: ${summary.newKids}.`,
    summary.newDays && `تفقّد جديد: ${summary.newDays} (مجموعة ويوم).`,
    summary.addedDays && `أيام يُضاف إليها حضور: ${summary.addedDays}.`,
    summary.edits && `تعديلات على أسماء: ${summary.edits}.`,
    summary.movedKids.length && `ينتقل إلى مجموعة أخرى: ${summary.movedKids.join('، ')}.`,
    summary.removedKids.length && `يُحذف: ${summary.removedKids.join('، ')}.`,
    summary.removedGroups.length && `تُحذف المجموعات: ${summary.removedGroups.join('، ')}.`,
    summary.over && 'بعض ما في الملف لم يُضف لبلوغ الحد الأقصى.',
  ].filter(Boolean)
  /* تغيير لا يظهر أثره (علامة أُضيفت ثم أُلغيت على جهاز المرسِل) */
  if (changed && !lines.length && !summary.replacedDays.length) lines.push('تحديث في السجلّ بلا تغيير في الأعداد.')

  /* ما لا بدّ أن يراه المستخدم أياً كانت النتيجة */
  const problems = (
    <>
      {unread}
      {foreign.length > 0 && (
        <div className="mt-3">
          <p className="fajr-label">من حملة أخرى:</p>
          <ul className="fajr-hint !mt-0 mb-2">{foreign.map((r, i) => <li key={i} className="break-words">{r.name} (حملة «{r.incoming.name}»)</li>)}</ul>
          <button type="button" aria-pressed={choice === 'add'} onClick={() => setChoice(choice === 'add' ? '' : 'add')} className="fm-restore">
            <span className="fm-restore-box" aria-hidden>{choice === 'add' && <Check size={16} strokeWidth={3.5} />}</span>
            <span className="min-w-0 flex-1 text-start">أضف مجموعاتها إلى حملتي</span>
          </button>
        </div>
      )}
    </>
  )

  const deleted = deletedInFiles(campaign, incomings, merged)
  const chosen = deleted.filter((d) => back.has(d.key))

  function apply() {
    let over = 0
    setMasjid((s) => {
      /* من لا تفقّد عنده بلا نسخة، لا يُذكَّر بها بسبب ما استلمه للتوّ */
      const clean = !unsavedDates(s.campaign, s.backupAt)
      const restored = restoreDeleted(mergeMany(s.campaign, incomings).campaign, chosen)
      over = restored.over
      return { ...s, campaign: restored.campaign, backupAt: clean ? Date.now() : s.backupAt }
    })
    const done = batch ? 'طُبّقت الملفات.' : 'طُبّق الملف.'
    onDone(over ? 'طُبّق، وبقي بعض المحذوف خارجاً لبلوغ الحد الأقصى.' : chosen.length ? 'أُعيد ما اخترته.' : done)
  }

  const toggle = (key) => setBack((b) => { const next = new Set(b); if (!next.delete(key)) next.add(key); return next })
  const restoreList = deleted.length > 0 && (
    <div className="mt-3" role="group" aria-labelledby="fm-restore">
      <p id="fm-restore" className="fajr-label">حذفتَه من هذا الجهاز، وهو في {batch ? 'الملفات' : 'الملف'}:</p>
      <p className="fajr-hint !mt-0 mb-2">علّم ما تريد إعادته. ما لا تعلّمه يبقى محذوفاً.</p>
      {deleted.length > 1 && (
        <button type="button" onClick={() => setBack(new Set(chosen.length === deleted.length ? [] : deleted.map((d) => d.key)))} className="fajr-chip-btn mb-2">
          {chosen.length === deleted.length ? 'ألغِ التحديد' : `حدّد الكل (${deleted.length})`}
        </button>
      )}
      <ul className="space-y-1.5">
        {deleted.map((d) => (
          <li key={d.key}>
            <button type="button" aria-pressed={back.has(d.key)} onClick={() => toggle(d.key)} className="fm-restore">
              <span className="fm-restore-box" aria-hidden>{back.has(d.key) && <Check size={16} strokeWidth={3.5} />}</span>
              <span className="min-w-0 flex-1 text-start break-words">{d.kid ? `${d.name} (${d.group})` : `مجموعة «${d.name}»`}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )

  if (!changed && deleted.length) {
    return (
      <Sheet title={batch ? 'في الملفات محذوفات' : 'في الملف محذوفات'} onClose={onClose}>
        {problems}
        {restoreList}
        {chosen.length > 0 && <button type="button" onClick={apply} className={`${btn} w-full mt-4`} style={gold}>أعِد المحدَّد ({chosen.length})</button>}
        <button type="button" onClick={onClose} className={`${btn} w-full ${chosen.length ? 'mt-2' : 'mt-4'}`} style={soft}>إغلاق</button>
      </Sheet>
    )
  }

  if (!changed) {
    return (
      <Sheet title={batch ? 'لا جديد في هذه الملفات' : 'لا جديد في هذا الملف'} onClose={onClose}>
        <p className="fajr-sheet-text">{!incomings.length ? 'لم يُضمّ شيء من الملفات المقروءة.' : batch ? 'كل ما فيها موجود على جهازك، أو أقدم مما عندك.' : 'كل ما فيه موجود على جهازك، أو أقدم مما عندك.'}</p>
        {problems}
        <button type="button" onClick={onClose} className={`${btn} w-full mt-4`} style={gold}>حسناً</button>
      </Sheet>
    )
  }

  return (
    <Sheet title="ما الذي سيتغيّر؟" onClose={onClose}>
      <ul className="space-y-1.5 fajr-sheet-text list-disc ps-5">{lines.map((l) => <li key={l}>{l}</li>)}</ul>
      {problems}
      {summary.replacedDays.length > 0 && (
        <div className="mt-3">
          <p className="fajr-label">أيام يُلغى فيها شيء من تسجيلك بتعديل أحدث:</p>
          <ul className="space-y-1.5">
            {summary.replacedDays.slice(0, 12).map((d) => (
              <li key={d.group + d.date} className="rounded-xl px-3 py-2 text-[13.5px] font-bold" style={chip}>
                {d.group} · {formatNumeric(d.date)}: {describe(d.from)} ← يصير {describe(d.to)}
              </li>
            ))}
          </ul>
          {summary.replacedDays.length > 12 && <p className="fajr-hint">و{summary.replacedDays.length - 12} غيرها.</p>}
        </div>
      )}
      {summary.renumbered.length > 0 && (
        <p className="fajr-hint mt-3">تغيّرت أرقام لأن رقمها مستعمل: {summary.renumbered.map((r) => `${r.name} صار ${r.n}`).join('، ')}.</p>
      )}
      {summary.repeated.length > 0 && (
        <p className="fajr-hint mt-3">أسماء مكررة في مجموعة واحدة، راجعها: {summary.repeated.slice(0, 8).map((r) => `${r.name} (${r.group})`).join('، ')}.</p>
      )}
      {restoreList}
      <button type="button" onClick={apply} className={`${btn} w-full mt-4`} style={gold}>{chosen.length ? `طبّق وأعِد المحدَّد (${chosen.length})` : 'طبّق'}</button>
      <button type="button" onClick={onClose} className={`${btn} w-full mt-2`} style={soft}>إلغاء</button>
    </Sheet>
  )
}
