import { useId } from 'react'
import { Download } from 'lucide-react'
import { btn, soft } from '../ui.js'

/* بلا accept عمداً: ملف مستلَم من واتساب قد يُحفظ بنوع غير text/plain فيُخفيه منتقي أندرويد
   ولو كان في «التنزيلات». والتحقق يتم بعد القراءة (decodeFile) برسالة واضحة.
   يختار ملف النقل (أو عدة ملفات مع multiple) ويسلّم [{ name, text }]. القيمة تُفرَّغ فيُختار
   الملف نفسه ثانية. children يحلّ محلّ شكل الزر (سطر «الإعداد») */
export default function ImportButton({ onFiles, multiple = false, label = 'استلم الملف', className = `${btn} w-full`, style = soft, children }) {
  const id = useId()
  async function pick(e) {
    const files = Array.from(e.target.files || [])
    e.target.value = ''
    if (!files.length) return
    onFiles(await Promise.all(files.map(async (file) => ({
      name: file.name,
      /* فوق هذا الحجم ليس ملفنا، ولا يُحمَّل إلى الذاكرة */
      text: file.size > 24_000_000 ? '' : await file.text().catch(() => ''),
    }))))
  }
  return (
    <>
      <input id={id} type="file" multiple={multiple} onChange={pick} className="sr-only fm-file" />
      <label htmlFor={id} className={`${className} fm-file-label`} style={children ? undefined : style}>{children || <><Download size={18} /> {label}</>}</label>
    </>
  )
}
