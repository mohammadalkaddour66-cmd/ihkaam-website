import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Share2, ImageDown, FileDown, Printer, Loader2 } from 'lucide-react'
import Sheet from './Sheet.jsx'
import { btn, gold, primary, soft, chip } from './ui.js'
import { track } from './track.js'
import { makeOutput } from './draw.js'
import { canvasToBlob, saveBlob, shareBlob, safeFileName } from '../canvasKit'
import { usePrint, useCanShareFiles } from '../hooks'
import { buildPdf, A4_LANDSCAPE } from '../../../tools/files/pdf.js'
import { TOOL_CREDIT_URL } from '../../../config/tools'

const A4_PORTRAIT = { w: A4_LANDSCAPE.h, h: A4_LANDSCAPE.w }
const SHARE_CAPTION = 'تحدي الفجر للأطفال: https://ihkaam.app/fajr'

const KINDS = {
  cert: {
    title: 'شهادة البطل', file: 'شهادة', pdf: true, landscape: true,
    make: (o) => makeOutput('cert', o),
  },
  share: {
    title: 'بطاقة المشاركة', file: 'رجال-الفجر', pdf: false,
    make: (o) => makeOutput('share', o),
  },
  print: {
    title: 'بطاقة للطباعة', file: 'بطاقة-الفجر', pdf: true,
    make: (o) => makeOutput('print', o),
  },
}

/* معاينة المخرَج (الصورة نفسها التي تُحمَّل) وأزراره. في متصفح إنستغرام وفيسبوك لا يعمل
   التحميل ولا الطباعة غالباً، فيُرشَد الأهل إلى الضغط المطوّل على الصورة. */
export default function OutputSheet({ kind, kid, today, inApp, onClose }) {
  const K = KINDS[kind]
  const [filled, setFilled] = useState(false)
  const [out, setOut] = useState(null)
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')
  const { printing, print } = usePrint()
  const sharable = useCanShareFiles()
  const key = `${kind}|${kid.id}|${kid.name}|${kid.done.join(',')}|${kid.start}|${kid.days}|${filled}|${today}`

  useEffect(() => {
    let alive = true
    K.make({ kid, today, filled })
      .then(async ({ canvas, link }) => {
        const png = await canvasToBlob(canvas, 'image/png')
        if (!alive) return
        setOut({ key, canvas, link, png, preview: canvas.toDataURL('image/jpeg', 0.92) })
      })
      .catch(() => { if (alive) setError('تعذّر إنشاء الصورة. أغلق النافذة وجرّب مرة أخرى.') })
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  /* إصدار الشهادة يُعدّ مرة عند ظهورها */
  const issued = kind === 'cert' && !!out
  useEffect(() => { if (issued) track('cert') }, [issued])

  const ready = out?.key === key ? out : null
  const name = `${K.file}-${safeFileName(kid.name, 'بطل')}`
  const count = () => { if (kind !== 'cert') track(kind) }

  async function share() {
    count()
    try { await shareBlob(ready.png, `${name}.png`, `${kid.name} من رجال الفجر\n${SHARE_CAPTION}`) }
    catch (e) { if (e?.name !== 'AbortError') saveBlob(ready.png, `${name}.png`) }
  }
  function image() {
    count()
    saveBlob(ready.png, `${name}.png`)
    setMsg('حُفظت الصورة في التنزيلات.')
  }
  async function pdf() {
    count()
    const blob = await canvasToBlob(ready.canvas, 'image/jpeg', 0.93)
    const page = {
      jpeg: new Uint8Array(await blob.arrayBuffer()), width: ready.canvas.width, height: ready.canvas.height,
      links: [{ ...ready.link, url: TOOL_CREDIT_URL }],
    }
    saveBlob(new Blob([buildPdf([page], { pageSize: K.landscape ? A4_LANDSCAPE : A4_PORTRAIT, title: 'Fajr' })], { type: 'application/pdf' }), `${name}.pdf`)
    setMsg('حُفظ ملف PDF في التنزيلات.')
  }

  return (
    <Sheet title={K.title} onClose={onClose}>
      {kind === 'print' && (
        <div className="grid grid-cols-2 gap-1.5 mb-3" role="radiogroup" aria-label="نوع البطاقة">
          {[[false, 'فارغة للبدء من الصفر'], [true, 'بالإنجاز المسجّل']].map(([v, t]) => (
            <button key={t} type="button" role="radio" aria-checked={filled === v} onClick={() => { setFilled(v); setMsg('') }}
              className="rounded-xl min-h-[48px] px-2 text-[13.5px] font-bold cursor-pointer" style={filled === v ? gold : chip}>{t}</button>
          ))}
        </div>
      )}

      <div className="rounded-2xl p-2 grid place-items-center min-h-[200px]" style={{ background: 'rgba(0,0,0,.35)' }}>
        {ready
          ? <img src={ready.preview} alt={`${K.title} باسم ${kid.name}`} className="max-w-full w-auto max-h-[52dvh] rounded-lg" style={{ WebkitTouchCallout: 'default' }} />
          : error ? <p role="alert" className="text-[14px] font-bold text-center px-4" style={{ color: '#FFB4A0' }}>{error}</p>
            : <Loader2 size={30} className="animate-spin" color="#F1CC7C" aria-label="جارٍ الرسم" />}
      </div>

      {inApp && (
        <p className="fajr-summary mt-3">
          لحفظ الصورة هنا: اضغط عليها مطوّلاً. وللتحميل وPDF والطباعة افتح الصفحة في Chrome أو Safari.
        </p>
      )}

      <div className="grid grid-cols-2 gap-2 mt-3">
        {sharable && <button type="button" disabled={!ready} onClick={share} className={`${btn} col-span-2`} style={gold}><Share2 size={19} /> شارك</button>}
        {!inApp && (
          <>
            <button type="button" disabled={!ready} onClick={image} className={`${btn} ${K.pdf ? '' : 'col-span-2'}`} style={sharable ? soft : primary}><ImageDown size={18} /> حمّل صورة</button>
            {K.pdf && <button type="button" disabled={!ready} onClick={pdf} className={btn} style={soft}><FileDown size={18} /> حمّل PDF</button>}
            {K.pdf && <button type="button" disabled={!ready} onClick={() => { count(); print({ landscape: K.landscape }) }} className={`${btn} col-span-2`} style={soft}><Printer size={18} /> اطبع على ورقة A4</button>}
          </>
        )}
      </div>
      <p className="text-[13px] font-bold text-[#F1CC7C] mt-2" aria-live="polite">{msg}</p>

      {printing && ready && createPortal(
        <div className={`print-root ${K.landscape ? 'print-landscape' : 'print-poster'}`} dir="rtl">
          <div className={K.landscape ? 'print-cert-wrap' : 'print-poster-wrap'}>
            <img className="print-cert" src={ready.preview} alt="" />
          </div>
        </div>,
        document.body,
      )}
    </Sheet>
  )
}
