/* ══════════════════════════════════════════════════════════════════
   مخرَجات «رجال الفجر» على canvas بخط الموقع: بطاقة المشاركة (ستوري 9:16)،
   وبطاقة المتابعة للطباعة (A4)، وخيارات شهادة «بطل من رجال الفجر».
   الرسم صورةٌ كاملة، فلا تتقطع الحروف في PDF ولا في الطباعة.
   ألوان الفجر: كحليّ وذهبي. بطاقة الشاشة ليلية، وما يُطبع خلفيته فاتحة توفيراً للحبر.
   ══════════════════════════════════════════════════════════════════ */
import { C, font, fitText, roundRect, khatam, ensureFonts, drawCredit } from '../canvasKit'
import { FAJR_CERT, achievementLine, daysLabel, dayDate, endDate, isDone } from '../../../tools/fajr/core.js'
import { weekday, WEEKDAYS_AR, formatNumeric } from '../../../tools/quran/dates.js'
import { starField, MOSQUE_PATH } from './scene.js'
import { drawCertificate } from '../certificate'


const NIGHT = '#050811'
const NAVY = FAJR_CERT.color
const CREAM = '#FBF3E0'

/* مخطوطة «رجال الفجر» (الصورة نفسها التي في الصفحة) ملوَّنة بتدرّج: سطرٌ واحد، أو مكدّسة.
   تعيد false إن تعذّر تحميلها */
const TITLES = { line: '/tools/fajr/title.svg', stacked: '/tools/fajr/title-stacked.svg' }
const titleImages = {}
function loadTitle(form) {
  titleImages[form] ??= new Promise((resolve) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => { delete titleImages[form]; resolve(null) }
    img.src = TITLES[form]
  })
  return titleImages[form]
}
async function drawTitle(ctx, { cx, y, width, colors, form = 'line' }) {
  const img = await loadTitle(form)
  if (!img) return false
  const c = document.createElement('canvas')
  c.width = width
  c.height = Math.round((width * img.height) / img.width)
  const x = c.getContext('2d')
  x.drawImage(img, 0, 0, c.width, c.height)
  x.globalCompositeOperation = 'source-in'
  const g = x.createLinearGradient(0, 0, 0, c.height)
  colors.forEach((col, i) => g.addColorStop(colors.length > 1 ? i / (colors.length - 1) : 0, col))
  x.fillStyle = g
  x.fillRect(0, 0, c.width, c.height)
  ctx.drawImage(c, cx - width / 2, y)
  return true
}

/* ── بطاقة المشاركة: اسم الطفل وحده، بلا أعداد ولا تواريخ ── */
export async function drawShareCard({ name }) {
  await ensureFonts()
  const W = 1080
  const H = 1920
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const ctx = cv.getContext('2d')
  ctx.direction = 'rtl'
  ctx.textAlign = 'center'

  const sky = ctx.createLinearGradient(0, 0, 0, H)
  sky.addColorStop(0, '#02050C')
  sky.addColorStop(0.36, '#0C1433')
  sky.addColorStop(0.55, '#222D5E')
  sky.addColorStop(0.67, '#5F5489')
  sky.addColorStop(0.76, '#B27A82')
  sky.addColorStop(0.84, '#EBA96C')
  sky.addColorStop(1, '#F9D394')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, W, H)

  /* النجوم حول الكتابة لا فوقها: مستطيلات العنوان والاسم تُترك صافية */
  const clear = [[230, 180, 850, 790], [60, 900, 1020, 1260], [470, 790, 610, 900]]
  for (const s of starField(90)) {
    const x = 60 + s.x * (W - 120)
    const y = 70 + s.y * 1100
    if (clear.some(([l, t, r, b]) => x > l && x < r && y > t && y < b)) continue
    khatam(ctx, x, y, 4 + s.r * 9, { fill: `rgba(240,207,140,${0.3 + s.r * 0.5})` })
  }

  /* الشمس خلف المسجد */
  const sunY = 1520
  const glow = ctx.createRadialGradient(W / 2, sunY, 60, W / 2, sunY, 620)
  glow.addColorStop(0, 'rgba(255,236,190,.95)')
  glow.addColorStop(0.35, 'rgba(240,200,120,.45)')
  glow.addColorStop(1, 'rgba(240,200,120,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, sunY - 620, W, 1240)
  ctx.beginPath()
  ctx.arc(W / 2, sunY, 210, 0, Math.PI * 2)
  ctx.fillStyle = '#F7DFA8'
  ctx.fill()

  /* المسجد: المسار مرسوم على 360×90 */
  ctx.save()
  const k = W / 360
  ctx.translate(0, H - 90 * k - 150)
  ctx.scale(k, k)
  ctx.fillStyle = NIGHT
  ctx.fill(new Path2D(MOSQUE_PATH))
  ctx.restore()
  ctx.fillStyle = NIGHT
  ctx.fillRect(0, H - 152, W, 152)

  ctx.fillStyle = 'rgba(251,243,224,.82)'
  ctx.font = font(400, 46)
  ctx.fillText('تحدي صلاة الفجر', W / 2, 222)
  if (!(await drawTitle(ctx, { cx: W / 2, y: 268, width: 580, form: 'stacked', colors: ['#FFF0C8', '#F2C56F', '#D29A44'] }))) {
    ctx.fillStyle = C.goldSoft
    ctx.font = font(700, 138)
    ctx.fillText('رجال الفجر', W / 2, 560)
  }

  khatam(ctx, W / 2, 845, 44, { stroke: C.goldSoft, width: 4 })
  khatam(ctx, W / 2, 845, 21, { fill: C.goldSoft })

  const nm = fitText(ctx, name, { weight: 700, max: 190, min: 84, width: W - 150, lines: 2 })
  ctx.fillStyle = CREAM
  ctx.font = font(700, nm.size)
  const top = 1085 - ((nm.lines.length - 1) * nm.size * 1.25) / 2
  nm.lines.forEach((l, i) => ctx.fillText(l, W / 2, top + i * nm.size * 1.25))

  drawCredit(ctx, { cx: W / 2, baseline: H - 62, size: 30, color: 'rgba(251,243,224,.82)', linkColor: C.goldSoft })
  return cv
}

/* ── بطاقة المتابعة A4 (1654×2339 بدقة 200): فارغة للبدء من الصفر، أو بالإنجاز المسجّل ── */
export const SHEET_W = 1654
export const SHEET_H = 2339

const columnsFor = (n) => (n <= 8 ? 2 : n <= 15 ? 3 : n <= 24 ? 4 : n <= 42 ? 5 : n <= 70 ? 7 : n <= 140 ? 10 : n <= 240 ? 12 : 15)

export async function drawPrintSheet({ kid, filled }) {
  await ensureFonts()
  const W = SHEET_W
  const H = SHEET_H
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const ctx = cv.getContext('2d')
  ctx.direction = 'rtl'
  ctx.textAlign = 'center'

  ctx.fillStyle = '#FFFEFB'
  ctx.fillRect(0, 0, W, H)
  /* إطار مزدوج: كحلي ثم ذهبي، ونجمة في كل ركن */
  ctx.strokeStyle = NAVY
  ctx.lineWidth = 7
  ctx.strokeRect(48, 48, W - 96, H - 96)
  ctx.strokeStyle = C.gold
  ctx.lineWidth = 2.5
  ctx.strokeRect(70, 70, W - 140, H - 140)
  for (const [x, y] of [[70, 70], [W - 70, 70], [70, H - 70], [W - 70, H - 70]]) {
    khatam(ctx, x, y, 32, { fill: NAVY })
    khatam(ctx, x, y, 17, { fill: C.goldSoft })
  }

  /* الرأس: بلا مساحات داكنة */
  if (!(await drawTitle(ctx, { cx: W / 2, y: 100, width: 500, colors: [NAVY] }))) {
    ctx.fillStyle = NAVY
    ctx.font = font(700, 130)
    ctx.fillText('رجال الفجر', W / 2, 265)
  }
  ctx.fillStyle = NAVY
  ctx.font = font(700, 44)
  ctx.fillText(`تحدي صلاة الفجر · ${daysLabel(kid.days)}`, W / 2, 378)
  ctx.fillStyle = C.goldDeep
  ctx.font = font(400, 34)
  ctx.fillText(`من ${formatNumeric(kid.start)} إلى ${formatNumeric(endDate(kid))}`, W / 2, 434)
  ctx.strokeStyle = C.gold
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(W / 2 - 330, 484); ctx.lineTo(W / 2 - 36, 484)
  ctx.moveTo(W / 2 + 36, 484); ctx.lineTo(W / 2 + 330, 484)
  ctx.stroke()
  khatam(ctx, W / 2, 484, 19, { fill: C.gold })

  const nm = fitText(ctx, kid.name, { weight: 700, max: 92, min: 50, width: W - 264 })
  ctx.fillStyle = NAVY
  ctx.font = font(700, nm.size)
  ctx.fillText(nm.lines[0], W / 2, 620)

  /* الشبكة: اليوم الأول أعلى اليمين */
  const area = { x: 100, y: 690, w: W - 200, h: 1360 }
  const cols = columnsFor(kid.days)
  const rows = Math.ceil(kid.days / cols)
  const gap = kid.days > 140 ? 7 : 16
  const cw = (area.w - gap * (cols - 1)) / cols
  const ch = Math.min(cw * 1.15, (area.h - gap * (rows - 1)) / rows)
  const offsetY = Math.max(0, (area.h - (rows * ch + (rows - 1) * gap)) / 2)
  for (let i = 0; i < kid.days; i++) {
    const col = i % cols
    const x = area.x + area.w - (col + 1) * cw - col * gap
    const y = area.y + offsetY + Math.floor(i / cols) * (ch + gap)
    const on = filled && isDone(kid, i)
    roundRect(ctx, x, y, cw, ch, Math.min(22, ch * 0.16))
    ctx.fillStyle = on ? '#FBF1DD' : '#FFFFFF'
    ctx.fill()
    ctx.strokeStyle = on ? C.gold : '#C6CBDF'
    ctx.lineWidth = on ? 3.5 : 2.5
    ctx.stroke()

    const cx = x + cw / 2
    const roomy = ch >= 150
    const numSize = Math.min(44, Math.max(15, ch * 0.2))
    ctx.fillStyle = NAVY
    ctx.font = font(700, numSize)
    ctx.fillText(String(i + 1), cx, y + numSize * 1.15)
    const r = Math.min(cw, ch) * (roomy ? 0.22 : 0.24)
    const cy = y + ch * (roomy ? 0.52 : 0.64)
    if (on) {
      khatam(ctx, cx, cy, r * 1.15, { fill: C.gold })
      khatam(ctx, cx, cy, r * 0.5, { fill: '#FBF1DD' })
    } else {
      ctx.beginPath()
      ctx.arc(cx, cy, r, 0, Math.PI * 2)
      ctx.strokeStyle = C.gold
      ctx.lineWidth = Math.max(2, r * 0.07)
      ctx.stroke()
    }
    if (roomy) {
      const d = dayDate(kid, i)
      /* اسم اليوم حيث تتّسع له الخانة */
      const f = fitText(ctx, `${cw >= 200 ? `${WEEKDAYS_AR[weekday(d)]} ` : ''}${formatNumeric(d)}`, { weight: 400, max: 26, min: 15, width: cw - 16 })
      ctx.fillStyle = '#566087'
      ctx.font = font(400, f.size)
      ctx.fillText(f.lines[0], cx, y + ch - ch * 0.09)
    }
  }

  ctx.fillStyle = NAVY
  ctx.font = font(700, 46)
  ctx.fillText(filled && kid.done.length ? achievementLine(kid.done.length, kid.days) : 'لوّن دائرة يومك بعد صلاة الفجر', W / 2, 2135)
  ctx.fillStyle = '#566087'
  ctx.font = font(400, 32)
  ctx.fillText('إن فاتك يوم فأكمل في الذي بعده: ما أنجزته محسوب لك', W / 2, 2192)

  const link = drawCredit(ctx, { cx: W / 2, baseline: H - 96, size: 26, color: C.goldDeep, linkColor: NAVY })
  return { canvas: cv, link }
}

/* خيارات drawCertificate لشهادة هذا الطفل: توقيع واحد في الوسط لولي الأمر */
export function certificateOptions(kid, today) {
  const none = { role: '', name: '' }
  return {
    design: 'art-gold', color: FAJR_CERT.color, logo: null, institute: '', kicker: 'بسم الله الرحمن الرحيم',
    title: FAJR_CERT.title,
    name: kid.name,
    gender: 'm',
    achievement: { type: 'custom', text: '' },
    text: { intro: FAJR_CERT.intro, body: achievementLine(kid.done.length, kid.days), dua: FAJR_CERT.dua },
    date: today, dateMode: 'both', dateNumeric: true, datePos: 'bottom', place: '',
    sig1: none, sig2: none, sig3: { role: 'ولي الأمر', name: '' },
    spacing: 'auto', sealSpot: false,
  }
}

/* المخرَج بنوعه: شهادة، أو بطاقة مشاركة، أو بطاقة طباعة. تستعمله نافذة المعاينة ومصغّرات «جوائزي». */
export async function makeOutput(kind, { kid, today, filled = false }) {
  if (kind === 'cert') {
    const canvas = document.createElement('canvas')
    const { link } = await drawCertificate(canvas, certificateOptions(kid, today))
    return { canvas, link }
  }
  if (kind === 'share') return { canvas: await drawShareCard({ name: kid.name }) }
  return drawPrintSheet({ kid, filled })
}
