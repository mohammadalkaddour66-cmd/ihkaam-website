import { useEffect, useState } from 'react'
import { Send, Trash2, Pencil, Plus, ChevronDown, ChevronLeft, FileSpreadsheet, Check, ArrowLeftRight } from 'lucide-react'
import Sheet from '../Sheet.jsx'
import { btn, gold, soft, danger, dangerSoft } from '../ui.js'
import { liveKids, liveGroups, findGroup, addGroup, editGroup, removeGroup, addKids, renameKid, removeKid, moveKids, groupCap, regularCount, LIMITS } from '../../../../tools/fajr/masjid/core.js'
import { parseNames } from '../../../../tools/fajr/masjid/names.js'
import { openLayer } from '../backLayer.js'
import { changeCampaign, getMasjid } from './store.js'
import { sendCampaign, sendGroupLink, SENT_TEXT } from './share.js'

const drafts = new Map() // ما لُصق ولم يُضَف: يبقى لو أُغلقت النافذة خطأً

/* مجموعة واحدة: لصق أسمائها وتعديلها. وللمدير وحده إرسالها لمشرفها وتحديد أطفال ونقلهم،
   ولصاحب الحملة اسمها وحذفها */
export default function GroupSheet({ role, campaign, group, today, onClose, onMore, onExcel, onEmptied }) {
  const [name, setName] = useState(group.name)
  const [paste, setText] = useState(() => drafts.get(group.id) || '')
  const [adding, setAdding] = useState(false)
  const setPaste = (text) => { drafts.set(group.id, text); setText(text) }
  const [message, setMessage] = useState('')
  const [editing, setEditing] = useState(null) // { id, name, confirm }
  const [dropping, setDropping] = useState(false)
  const [options, setOptions] = useState(false) // اسم المجموعة وحذفها
  const [picked, setPicked] = useState(null) // null خارج التحديد، وإلا معرّفات المحدَّدين
  const [moving, setMoving] = useState(false) // اختيار المجموعة التي يُنقلون إليها
  const [newGroup, setNewGroup] = useState('')
  const kids = liveKids(group)
  const selecting = picked !== null
  const chosen = selecting ? kids.filter((k) => picked.has(k.id)) : []
  /* «رجوع» الهاتف يخرج من خطوة النقل ثم من التحديد، قبل إغلاق النافذة */
  useEffect(() => (selecting ? openLayer(() => setPicked(null)) : undefined), [selecting])
  useEffect(() => (moving ? openLayer(() => setMoving(false)) : undefined), [moving])
  const parsed = parseNames(paste, kids.map((k) => k.name), LIMITS.nameMax)
  const cap = groupCap(group)
  const room = cap - kids.length

  const dupes = parsed.names.length - parsed.fresh.length

  /* الافتراضي الجدد وحدهم، والمكرر لا يُضاف إلا بطلب صريح */
  function add(list) {
    changeCampaign((c) => addKids(c, group.id, list).campaign)
    const n = Math.min(list.length, room)
    const skipped = list === parsed.fresh && dupes ? ` ولم يُضف المكرر (${dupes}).` : ''
    setMessage(list.length > room ? `أُضيف ${n}، وبقي ${list.length - n}: حد المجموعة ${cap}. أنشئ لهم مجموعة أخرى.${skipped}` : `أُضيف ${n} إلى المجموعة.${skipped}`)
    setPaste(list.slice(n).join('\n'))
    setAdding(list.length > room)
  }

  const toggle = (id) => setPicked((p) => { const next = new Set(p); if (!next.delete(id)) next.add(id); return next })

  /* ينقل المحدَّدين إلى مجموعة موجودة (gid) أو جديدة (title). من لم يتّسع لهم المكان يبقون محدَّدين */
  function move({ gid, title }) {
    const ids = chosen.map((k) => k.id)
    let result = null
    changeCampaign((c) => {
      let next = c
      let to = gid
      if (!to) ({ campaign: next, id: to } = addGroup(c, { name: title }))
      if (!to) return c
      const done = moveKids(next, group.id, ids, to, today)
      result = { ...done, name: findGroup(done.campaign, to)?.name }
      return done.moved ? done.campaign : c
    })
    setMoving(false)
    setNewGroup('')
    if (!result?.moved) return setMessage('لم يُنقل أحد: لا تتّسع تلك المجموعة.')
    const text = `نُقل ${result.moved} إلى «${result.name}».${result.left ? ` وبقي ${result.left}: لا تتّسع لهم.` : ''}`
    /* فُرز آخر من في «بلا مجموعة» فزالت، والرسالة تظهر في قائمة المجموعات */
    if (!findGroup(getMasjid().campaign, group.id)) return onEmptied?.(text)
    setMessage(text)
    setPicked(result.left ? new Set(ids) : null)
  }

  function saveInfo(e) {
    e.preventDefault()
    changeCampaign((c) => editGroup(c, group.id, { name }))
    setMessage('حُفظ.')
  }
  const changed = name.trim() !== group.name
  const owner = role !== 'supervisor' // صاحب الحملة: المدير، ومن يتفقّد وحده
  const pasting = !kids.length || adding || !!paste.trim()

  if (moving) {
    const targets = liveGroups(campaign).filter((g) => g.id !== group.id && !g.pool)
    return (
      <Sheet title={`نقل ${chosen.length} إلى…`} onClose={onClose}>
        {targets.length > 0 && (
          <ul className="space-y-2">
            {targets.map((g) => {
              const n = liveKids(g).length
              const full = n >= groupCap(g)
              return (
                <li key={g.id}>
                  <button type="button" disabled={full} onClick={() => move({ gid: g.id })} className="fm-choice">
                    <span className="min-w-0 flex-1"><b className="break-words">{g.name}</b><small>{full ? 'ممتلئة' : `${n} طفلاً`}</small></span>
                    <ChevronLeft size={18} aria-hidden className="shrink-0 opacity-60" />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        {regularCount(campaign.groups) < LIMITS.maxGroups && (
          <form onSubmit={(e) => { e.preventDefault(); if (newGroup.trim()) move({ title: newGroup }) }} className="mt-4">
            <label htmlFor="fm-newgroup" className="fajr-label block">{targets.length ? 'أو مجموعة جديدة' : 'مجموعة جديدة'}</label>
            <input id="fm-newgroup" className="fajr-field" value={newGroup} maxLength={LIMITS.groupMax} onChange={(e) => setNewGroup(e.target.value)} placeholder="مثل: الأشبال" />
            <button type="submit" disabled={!newGroup.trim()} className={`${btn} w-full mt-2`} style={gold}>أنشئ وانقل</button>
          </form>
        )}
        <button type="button" onClick={() => setMoving(false)} className={`${btn} w-full mt-2`} style={soft}>رجوع</button>
      </Sheet>
    )
  }

  if (selecting) {
    const all = chosen.length === kids.length
    return (
      <Sheet title={group.name} onClose={onClose}>
        <p role="status" className={message ? 'fm-ok mb-3' : 'sr-only'}>{message}</p>
        <div className="flex items-center justify-between gap-2">
          <button type="button" onClick={() => setPicked(new Set(all ? [] : kids.map((k) => k.id)))} className="fajr-chip-btn">{all ? 'ألغِ تحديد الكل' : `تحديد الكل (${kids.length})`}</button>
          <button type="button" onClick={() => { setPicked(null); setMessage('') }} className="fajr-chip-btn">إلغاء</button>
        </div>
        <ul className="space-y-1.5 mt-3">
          {kids.map((k) => (
            <li key={k.id}>
              <button type="button" role="checkbox" aria-checked={picked.has(k.id)} onClick={() => toggle(k.id)} className="fm-restore">
                <span className="fm-restore-box" aria-hidden>{picked.has(k.id) && <Check size={16} strokeWidth={3.5} />}</span>
                <span className="min-w-0 flex-1 text-start break-words">{k.name}</span>
                <span className="fm-sub shrink-0">{k.n}</span>
              </button>
            </li>
          ))}
        </ul>
        {chosen.length > 0 && (
          <div className="fm-movebar">
            <button type="button" onClick={() => { setMessage(''); setMoving(true) }} className={`${btn} w-full`} style={gold}>
              <ArrowLeftRight size={18} /> نقل إلى مجموعة ({chosen.length})
            </button>
          </div>
        )}
      </Sheet>
    )
  }

  return (
    <Sheet title={group.name} onClose={onClose}>
      <p role="status" className={message ? 'fm-ok mb-3' : 'sr-only'}>{message}</p>

      {role === 'manager' && group.pool && kids.length > 0 && <p className="fajr-sheet-text mb-3">اضغط «تحديد»، ثم انقلهم إلى مجموعاتهم.</p>}

      {role === 'manager' && !group.pool && kids.length > 0 && (
        <div className="mb-3">
          <button type="button" onClick={async () => setMessage(SENT_TEXT[await sendGroupLink(campaign, group.id)])} className={`${btn} w-full`} style={gold}>
            <Send size={18} /> أرسل المجموعة لمشرفها
          </button>
          <p className="fajr-hint text-center">اختر واتساب ثم المشرف، فيصله رابط يضغطه فتفتح مجموعته.</p>
          <button type="button" onClick={async () => setMessage(SENT_TEXT[await sendCampaign(campaign, group.id)])} className="fm-link w-full justify-center">أو أرسلها ملفاً</button>
        </div>
      )}

      {pasting ? (
        <div>
          <label htmlFor="fm-paste" className="fajr-label block">الصق الأسماء، كل اسم في سطر</label>
          <textarea id="fm-paste" className="fajr-field fm-textarea" rows={5} value={paste} onChange={(e) => { setPaste(e.target.value); setMessage('') }} placeholder={'أحمد محمد\nعمر خالد\nيوسف حسن'} />
          {paste.trim() && (
            <>
              <p className="fajr-hint">
                {!parsed.names.length ? 'لم أجد أسماء في النص.'
                  : `${dupes ? 'الجدد' : 'الأسماء المقروءة'}: ${parsed.fresh.length}${parsed.fresh.length ? ` (${parsed.fresh.slice(0, 3).join('، ')}${parsed.fresh.length > 3 ? '…' : ''})` : ''}`}
                {dupes > 0 && ` · مكرر: ${dupes} (${parsed.repeated.slice(0, 3).join('، ')}${dupes > 3 ? '…' : ''})`}
              </p>
              {room <= 0 && <p className="fm-warn mt-2">المجموعة ممتلئة ({cap}). أنشئ مجموعة أخرى.</p>}
              <button type="button" onClick={() => add(parsed.fresh)} disabled={!parsed.fresh.length || room <= 0} className={`${btn} w-full mt-2`} style={gold}>
                {!dupes ? `أضف ${parsed.fresh.length || ''} إلى المجموعة` : parsed.fresh.length ? `أضف الجدد فقط (${parsed.fresh.length})` : 'لا أسماء جديدة'}
              </button>
              {dupes > 0 && room > 0 && (
                <button type="button" onClick={() => add(parsed.names)} className="fm-link w-full justify-center">طفلان بالاسم نفسه؟ أضف الكل ({parsed.names.length})</button>
              )}
            </>
          )}
        </div>
      ) : (
        <button type="button" onClick={() => setAdding(true)} className={`${btn} w-full`} style={soft}><Plus size={18} /> أضف أسماء</button>
      )}

      {kids.length > 0 && (
        <>
          <div className="flex items-center justify-between gap-2 mt-4">
            <h3 className="fajr-label">الأسماء ({kids.length})</h3>
            {role === 'manager' && <button type="button" onClick={() => { setMessage(''); setEditing(null); setPicked(new Set()) }} className="fajr-chip-btn">تحديد</button>}
          </div>
          <ul className="fm-rows">
            {kids.map((k) => (editing?.id === k.id ? (
              <li key={k.id} className="!flex-wrap">
                <input className="fajr-field !min-h-[46px]" value={editing.name} maxLength={LIMITS.nameMax} aria-label={`اسم الطفل رقم ${k.n}`} onChange={(e) => setEditing({ ...editing, name: e.target.value })} autoFocus />
                <button type="button" onClick={() => { changeCampaign((c) => renameKid(c, group.id, k.id, editing.name)); setEditing(null) }} className="fajr-chip-btn">احفظ</button>
                <button type="button" onClick={() => setEditing(null)} className="fajr-chip-btn">إلغاء</button>
                <button type="button" className="fajr-chip-btn !text-[#FFB4A0]"
                  onClick={() => { if (!editing.confirm) return setEditing({ ...editing, confirm: true }); changeCampaign((c) => removeKid(c, group.id, k.id)); setEditing(null) }}>
                  <Trash2 size={15} /> {editing.confirm ? 'اضغط ثانية للحذف' : 'احذف'}
                </button>
              </li>
            ) : (
              <li key={k.id}>
                <span className="fm-num !w-8 !h-8 !text-[13px]">{k.n}</span>
                <b className="flex-1 min-w-0 break-words">{k.name}</b>
                <button type="button" onClick={() => setEditing({ id: k.id, name: k.name })} aria-label={`عدّل ${k.name}`} className="fm-icon"><Pencil size={16} /></button>
              </li>
            )))}
          </ul>
        </>
      )}

      {owner && (
        <button type="button" onClick={() => { setOptions((v) => !v); setDropping(false) }} aria-expanded={options} className="fajr-more mt-5">
          <span>اسم المجموعة وحذفها</span>
          <ChevronDown size={18} className={`shrink-0 ${options ? 'rotate-180' : ''}`} />
        </button>
      )}
      {owner && options && (
        <>
          <form onSubmit={saveInfo} className="mt-3 space-y-3">
            <div>
              <label htmlFor="fm-gname" className="fajr-label block">اسم المجموعة</label>
              <input id="fm-gname" className="fajr-field" value={name} maxLength={LIMITS.groupMax} onChange={(e) => setName(e.target.value)} />
            </div>
            {changed && <button type="submit" disabled={!name.trim()} className={`${btn} w-full`} style={gold}>احفظ التعديل</button>}
          </form>

          {dropping ? (
            <div className="mt-4 space-y-2">
              <p className="fajr-sheet-text">تُحذف «{group.name}» بأسمائها وما سُجّل لها. {role === 'manager' ? 'وتعود إن استلمت من «النتائج» نسخة حُفظت قبل الحذف.' : 'ولا تعود إلا بنسخة حُفظت قبل الحذف، تفتحها من شاشة البداية بعد حذف الحملة.'}</p>
              <button type="button" onClick={() => { changeCampaign((c) => removeGroup(c, group.id)); onClose() }} className={`${btn} w-full`} style={danger}>نعم، احذف المجموعة</button>
              <button type="button" onClick={() => setDropping(false)} className={`${btn} w-full`} style={soft}>أبقِها</button>
            </div>
          ) : (
            <button type="button" onClick={() => setDropping(true)} className={`${btn} w-full mt-3`} style={dangerSoft}>
              <Trash2 size={16} /> احذف المجموعة
            </button>
          )}
        </>
      )}
      {onExcel && <button type="button" onClick={onExcel} className="fm-link w-full justify-center mt-2"><FileSpreadsheet size={16} /> استيراد من Excel</button>}
      {onMore && <button type="button" onClick={onMore} className="fm-link w-full justify-center"><Plus size={16} /> مجموعة أخرى</button>}
    </Sheet>
  )
}
