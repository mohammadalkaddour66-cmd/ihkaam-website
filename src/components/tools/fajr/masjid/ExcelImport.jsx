import { useId, useState } from 'react'
import { FileSpreadsheet, Download, Check, ChevronLeft } from 'lucide-react'
import Sheet from '../Sheet.jsx'
import { btn, gold, soft } from '../ui.js'
import { saveBlob } from '../../canvasKit.js'
import { makeXlsx } from '../../../../tools/files/xlsx.js'
import { readSheets, columnsOf, namesFrom, freshNames, importNames, roomFor } from '../../../../tools/fajr/masjid/roster.js'
import { setMasjid, getMasjid } from './store.js'

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
const template = () => makeXlsx([['الاسم']], { widths: [34], colStyles: ['basic'], padRows: 100 })

/* استيراد الأسماء من Excel (للمدير ولمن يتفقّد وحده): الملف، فالورقة إن تعدّدت، فعمود الاسم،
   فمعاينة أول ثلاثة أسماء، ثم الإضافة. لا شيء يتغيّر قبل الموافقة */
export default function ExcelImport({ campaign, solo, onClose, onDone }) {
  const id = useId()
  const [sheets, setSheets] = useState(null)
  const [sheet, setSheet] = useState(null) // رقم الورقة المختارة
  const [picked, setPicked] = useState([]) // الأعمدة بترتيب اختيارها
  const [header, setHeader] = useState(true)
  const [error, setError] = useState('')

  async function pick(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError('')
    setPicked([])
    setHeader(true)
    try {
      const next = await readSheets(file)
      setSheets(next)
      setSheet(next.length === 1 ? 0 : null)
    } catch (err) {
      setSheets(null)
      setError(/[؀-ۿ]/.test(err?.message || '') ? err.message : 'تعذّرت قراءة الملف.')
    }
  }

  const rows = sheet === null ? null : sheets?.[sheet]?.rows
  const names = rows ? namesFrom(rows, picked, header) : []
  const { fresh, dupes } = freshNames(campaign, names)
  const target = { solo, current: getMasjid().group }
  const adding = Math.min(fresh.length, roomFor(campaign, target))

  const toggle = (at) => setPicked((p) => (p.includes(at) ? p.filter((x) => x !== at) : p.length < 2 ? [...p, at] : [p[0], at]))

  function add() {
    const now = getMasjid().campaign
    const done = importNames(now, names, target)
    setMasjid((s) => ({ ...s, campaign: done.campaign, group: s.group || done.gid }))
    onDone([
      `أُضيف ${done.added} إلى «${done.title}».`,
      done.dupes ? `تُجوهل المكرر (${done.dupes}).` : '',
      done.over ? `لم يتّسع المكان لـ${done.over}.` : '',
    ].filter(Boolean).join(' '))
  }

  const file = (
    <>
      <input id={id} type="file" accept=".xlsx,.csv,.txt" onChange={pick} className="sr-only fm-file" />
      <label htmlFor={id} className={`${btn} w-full fm-file-label`} style={sheets ? soft : gold}><FileSpreadsheet size={18} /> {sheets ? 'اختر ملفاً آخر' : 'اختر ملف Excel'}</label>
    </>
  )

  return (
    <Sheet title="استيراد من Excel" onClose={onClose}>
      {error && <p role="alert" className="fm-error mb-3">{error}</p>}
      {!sheets ? (
        <div className="space-y-2.5">
          <p className="fajr-sheet-text">تُستورد الأسماء وحدها. بعد اختيار الملف تحدّد عمود الاسم.</p>
          {file}
          <button type="button" onClick={() => saveBlob(new Blob([template()], { type: XLSX_TYPE }), 'أسماء-رجال-الفجر.xlsx')} className={`${btn} w-full`} style={soft}>
            <Download size={18} /> نزّل ملفاً فارغاً جاهزاً
          </button>
        </div>
      ) : !rows ? (
        <div className="space-y-2.5">
          <p className="fajr-label">اختر ورقة واحدة</p>
          {sheets.map((s, i) => (
            <button key={i} type="button" onClick={() => { setSheet(i); setPicked([]) }} className="fm-choice">
              <span className="min-w-0 flex-1"><b className="break-words">{s.name || `ورقة ${i + 1}`}</b><small>الصفوف: {s.rows.length}</small></span>
              <ChevronLeft size={18} aria-hidden className="shrink-0 opacity-60" />
            </button>
          ))}
          {file}
        </div>
      ) : (
        <div className="space-y-3">
          {sheets.length > 1 && (
            <button type="button" onClick={() => setSheet(null)} className="fm-link">الورقة: {sheets[sheet].name} · غيّرها</button>
          )}
          <div role="group" aria-labelledby={`${id}-cols`}>
            <p id={`${id}-cols`} className="fajr-label">اضغط عمود الاسم</p>
            <p className="fajr-hint !mt-0 mb-2">والكنية في عمود منفصل؟ اضغطه بعده.</p>
            <div className="grid grid-cols-2 gap-2">
              {columnsOf(rows).map((c) => {
                const order = picked.indexOf(c.at) + 1
                return (
                  <button key={c.at} type="button" aria-pressed={!!order} onClick={() => toggle(c.at)} className="fm-col">
                    <b>{c.first || `عمود ${c.at + 1}`}</b>
                    <small>{c.second}</small>
                    {order > 0 && <i aria-label={`الترتيب ${order}`}>{order}</i>}
                  </button>
                )
              })}
            </div>
          </div>

          <button type="button" role="checkbox" aria-checked={header} onClick={() => setHeader((v) => !v)} className="fm-restore">
            <span className="fm-restore-box" aria-hidden>{header && <Check size={16} strokeWidth={3.5} />}</span>
            <span className="min-w-0 flex-1 text-start">الصف الأول عناوين</span>
          </button>

          {picked.length > 0 && (
            <div className="fm-preview" aria-live="polite">
              {names.length ? (
                <>
                  <p>هكذا ستُحفظ:</p>
                  <ol>{names.slice(0, 3).map((n, i) => <li key={i}>{n}</li>)}</ol>
                  <p>الأسماء: {names.length}{dupes > 0 && ` · مكرر يُتجاهل: ${dupes}`}</p>
                </>
              ) : <p>لا أسماء في هذا الاختيار.</p>}
            </div>
          )}
          {fresh.length > adding && <p className="fm-warn">يتّسع المكان لـ{adding} فقط من {fresh.length}.</p>}

          <button type="button" onClick={add} disabled={!adding} className={`${btn} w-full`} style={gold}>
            {!picked.length ? 'اختر عمود الاسم' : adding ? `أضف الأسماء (${adding})` : 'لا أسماء جديدة'}
          </button>
          {file}
        </div>
      )}
    </Sheet>
  )
}
