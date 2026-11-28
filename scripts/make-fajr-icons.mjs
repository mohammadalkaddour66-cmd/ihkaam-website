/* ══════════════════════════════════════════════════════════════════
   أيقونات «رجال الفجر» على الشاشة الرئيسية: مخطوطة الاسم بالذهب على ليلٍ كحليّ
   يشرق فيه الفجر خلف المسجد، وهلالٌ ونجمة في فراغ المخطوطة. تُشغَّل يدوياً
   وتُودَع الصور في public/tools/fajr/:

       node scripts/make-fajr-icons.mjs

   تقرأ المخطوطة من public/tools/fajr/title-stacked.svg.
   تحتاج Playwright (متصفح محلي)، فلا تعمل في البناء.
   ══════════════════════════════════════════════════════════════════ */
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'
import { MOSQUE_PATH } from '../src/components/tools/fajr/scene.js'

const OUT = path.resolve(import.meta.dirname, '..', 'public', 'tools', 'fajr')

const title = fs.readFileSync(path.join(OUT, 'title-stacked.svg'), 'utf8')
const [vx, vy, vw, vh] = /viewBox="([^"]+)"/.exec(title)[1].split(' ').map(Number)
const letters = title.match(/<path [^>]+\/>/g).join('')

/* safe: نسبة ما يبقى داخل الدائرة الآمنة. أيقونة maskable تُقصّ أطرافها، فيُصغَّر الرسم وتمتد الخلفية */
function svg(size, safe) {
  const k = safe
  const t = (512 * (1 - k)) / 2
  const W = 424 // عرض المخطوطة على مربع 512
  const s = W / vw
  const x = (512 - W) / 2
  const y = 42
  const place = (dy = 0) => `translate(${x} ${y + dy}) scale(${s}) translate(${-vx} ${-vy})`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="${size}" height="${size}">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#050A1C"/><stop offset=".42" stop-color="#121B42"/><stop offset=".66" stop-color="#2C2F66"/>
      <stop offset=".8" stop-color="#8A5C7C"/><stop offset=".9" stop-color="#E29A68"/><stop offset="1" stop-color="#F9D394"/>
    </linearGradient>
    <radialGradient id="sun"><stop offset="0" stop-color="#FFF1C4"/><stop offset=".4" stop-color="#FBD488" stop-opacity=".6"/><stop offset="1" stop-color="#F3B866" stop-opacity="0"/></radialGradient>
    <linearGradient id="gold" gradientUnits="userSpaceOnUse" x1="0" y1="${y}" x2="0" y2="${y + vh * s}">
      <stop offset="0" stop-color="#FFF4D2"/><stop offset=".45" stop-color="#F9D88C"/><stop offset=".78" stop-color="#EDB85C"/><stop offset="1" stop-color="#DA9D42"/>
    </linearGradient>
    <!-- التدرّج الذهبي على المخطوطة كلها: يُرسم عبر قناع، لأن لكل حرفٍ تحويله الخاص -->
    <mask id="letters" maskUnits="userSpaceOnUse" x="0" y="0" width="512" height="512"><g transform="${place()}" fill="#fff">${letters}</g></mask>
  </defs>
  <rect width="512" height="512" fill="url(#sky)"/>
  <rect y="${t + 470 * k}" width="512" height="512" fill="#050811"/>
  <g transform="translate(${t} ${t}) scale(${k})">
    <ellipse cx="256" cy="458" rx="250" ry="110" fill="url(#sun)"/>
    <path transform="translate(112 411) scale(.8)" d="${MOSQUE_PATH}" fill="#050811"/>
    <rect x="-90" y="470" width="692" height="200" fill="#050811"/>
    <path transform="translate(112 110) scale(.43)" d="M30-92A92 92 0 1 0 92 30 72 72 0 1 1 30-92Z" fill="url(#gold)"/>
    <g transform="translate(168 78)" fill="#F8D589"><rect x="-8" y="-8" width="16" height="16"/><rect x="-8" y="-8" width="16" height="16" transform="rotate(45)"/></g>
    <g transform="${place(7)}" fill="#02040C" opacity=".55">${letters}</g>
    <rect width="512" height="512" fill="url(#gold)" mask="url(#letters)"/>
  </g>
</svg>`
}

const ICONS = [
  ['icon-192.png', 192, 1],
  ['icon-512.png', 512, 1],
  ['icon-maskable-512.png', 512, 0.8],
  ['apple-touch-icon.png', 180, 0.96],
]

const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  for (const [file, size, safe] of ICONS) {
    await page.setViewportSize({ width: size, height: size })
    await page.setContent(`<style>*{margin:0}</style>${svg(size, safe)}`)
    await page.screenshot({ path: path.join(OUT, file) })
    console.log('✓', file)
  }
} finally {
  await browser.close()
}
