// أسماء الأطفال: قائمة ملصوقة من واتساب أو Excel ← أسماء نظيفة، والبحث السريع في التفقّد.
import { normVar } from '../../files/template.js'

export const toLatinDigits = (s) => String(s ?? '').replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x0660).replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 0x06f0)

/* مفتاح المقارنة والبحث: بلا تشكيل، وبهمزات وتاء مربوطة وياء موحّدة، وأرقام لاتينية. وNFKC
   يعيد أشكال الحروف المنسوخة من PDF إلى أصلها، والياء والكاف الفارسيتان من بعض لوحات المفاتيح */
export const normName = (s) => normVar(toLatinDigits(s).normalize('NFKC'))
  .replace(/ؤ/g, 'و').replace(/[ئی]/g, 'ي').replace(/ک/g, 'ك').toLowerCase()

/* الاسم نفسه ولو اختلفت مسافاته: «عبد الله» و«عبدالله» */
export const nameKey = (s) => normName(s).replace(/ /g, '')

const INVISIBLE = /[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g
const SYMBOLS = /[\p{Extended_Pictographic}\p{Emoji_Modifier}\ufe0f\u20e3]/gu
/* ما تضيفه واتساب عند نسخ عدة رسائل: «[12/1, 5:03 AM] أبو أحمد: » أو «1/12/2026، 5:03 - أبو أحمد: » */
const CHAT_STAMP = /^\s*(\[[^\]]{0,40}\]\s*[^:]{1,40}:|\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4}[,،]?\s+\d{1,2}:\d{2}[^-]{0,12}-\s*[^:]{1,40}:)\s*/
/* ترقيم أو نقطة تعداد في أول السطر */
const LEAD = /^[\s\-–—_•*·.●○▪▫■□◾◽►▶✓✔☑»«|#()[\]{}:،,؛;/\\0-9]+/
const TAIL = /[\s\-–—_•*·●○▪▫■□✓✔☑|#([{:،,؛;/\\.]+$/

/* خلايا ليست من الاسم في صف منسوخ من جدول */
const GENDER_CELL = /^(ذكر|انثي|طالب|طالبه|ولد|بنت)$/
/* صف ترويسة جدول: كل خلاياه عناوين أعمدة */
const HEAD_CELL = /^(م|#|ت|الرقم|رقم|(ال)?اسم( (الطالب|الطفل|الاول|الكامل|الثلاثي|الاب|العايله))?|الطالب|الاب|(ال)?كنيه|(ال)?عايله|النسبه|اللقب|الشهره|المجموعه|الحلقه|الصف|العمر)$/
const isHeadRow = (cells) => cells.length > 0 && cells.every((c) => HEAD_CELL.test(normName(c))) && cells.some((c) => /اسم|الطالب|كنيه/.test(normName(c)))

/* خلايا الاسم (الأول، فالأب، فالكنية) تُجمع بمسافة: حتى ثلاث خلايا نصية، ويُتخطّى عمود الرقم
   وما فيه أرقام (الصف والعمر والهاتف) وخلية الجنس */
export function joinCells(cells) {
  const text = cells.map((c) => String(c ?? '').trim()).filter((c) => /\p{L}/u.test(c))
  const parts = text.filter((c) => !/[0-9٠-٩۰-۹]/.test(c) && !GENDER_CELL.test(normName(c)))
  return parts.length ? parts.slice(0, 3).join(' ') : text[0] || ''
}

export function cleanName(raw, max = 48) {
  let line = String(raw ?? '').replace(INVISIBLE, '').replace(SYMBOLS, ' ').replace(CHAT_STAMP, '')
  if (line.includes('\t')) {
    const cells = line.split('\t').map((c) => c.trim()).filter(Boolean)
    if (isHeadRow(cells)) return ''
    line = joinCells(cells)
  } else if (isHeadRow([line.trim()])) return ''
  /* سطر عنوان مثل «أسماء المجموعة:» */
  if (/[:：]\s*$/.test(line)) return ''
  const name = toLatinDigits(line).replace(LEAD, '').replace(TAIL, '').replace(/\s+/g, ' ').trim()
  if ((name.match(/\p{L}/gu) || []).length < 2) return ''
  return [...name].slice(0, max).join('').trim()
}

/** نص ملصوق ← { names, fresh, repeated }. fresh: الجدد وحدهم. repeated: ما تكرر في القائمة أو كان
    موجوداً (لا يُضاف إلا إن طلبه المستخدم) */
export function parseNames(text, existing = [], max = 48) {
  let lines = String(text ?? '').split(/\r?\n/).filter((l) => l.trim())
  if (lines.length === 1 && /[،,؛;]/.test(lines[0])) lines = lines[0].split(/[،,؛;]/)
  const seen = new Set(existing.map(nameKey))
  const names = []
  const fresh = []
  const repeated = []
  for (const l of lines) {
    const name = cleanName(l, max)
    if (!name) continue
    const key = nameKey(name)
    if (seen.has(key)) repeated.push(name)
    else fresh.push(name)
    seen.add(key)
    names.push(name)
  }
  return { names, fresh, repeated }
}

/* ما يبدأ عند أول كل كلمة (وبعد «ال») موصولاً بلا مسافات، فيطابق «عبدالله» و«عبد الله» بعضهما */
const tails = (words) => words.flatMap((w, i) => {
  const rest = words.slice(i).join('')
  return /^ال./.test(w) ? [rest, rest.slice(2)] : [rest]
})

/** برقم الطفل (عربياً أو لاتينياً)، أو بأول اسمه أو أي جزء من أجزائه. المطابق تماماً أولاً. */
export function searchKids(kids, query) {
  const q = normName(query).trim()
  if (!q) return kids
  const joined = q.replace(/ /g, '')
  const ranked = []
  const numeric = /^\d+$/.test(q)
  for (const k of kids) {
    let rank = null
    if (numeric) {
      const n = String(k.n)
      rank = n === q ? 0 : n.startsWith(q) ? 1 : null
    } else {
      const name = normName(k.name)
      const words = name.split(' ')
      if (words.join('').startsWith(joined)) rank = 0
      else if (tails(words).some((t) => t.startsWith(joined))) rank = 1
      else if (q.includes(' ') && name.includes(q)) rank = 2
    }
    if (rank !== null) ranked.push([rank, k])
  }
  return ranked.sort((a, b) => a[0] - b[0] || a[1].n - b[1].n).map(([, k]) => k)
}
