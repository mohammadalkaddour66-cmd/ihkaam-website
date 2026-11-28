/* صورة مشاركة «رجال الفجر» (1200×630)، وهي أول ما يُرى في مجموعات واتساب: ليلٌ يشرق فيه
   الفجر، والمخطوطة في الوسط، وفوانيس معلّقة، والمسجد. المسجد والفوانيس هما رسم الصفحة
   نفسه (يُحمَّلان بـVite)، فتبقى الصورة مطابقة لما يفتحه من يضغط الرابط.
   العنوان والمخطوطة داخل المربع الأوسط (630×630)، فلا يقطعهما قصّ المعاينة المربّعة. */
import fs from 'node:fs'
import path from 'node:path'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { starField } from '../../src/components/tools/fajr/scene.js'

const W = 1200
const H = 630

async function art(root) {
  const vite = await createServer({ root, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } })
  try {
    const { Mosque } = await vite.ssrLoadModule('/src/components/tools/fajr/Scene.jsx')
    const { Lantern, LanternDefs } = await vite.ssrLoadModule('/src/components/tools/fajr/Lantern.jsx')
    const defs = renderToStaticMarkup(h('svg', null, h(LanternDefs))).replace(/^<svg>|<\/svg>$/g, '')
    /* [x، طول الخيط، التكبير] */
    const hanging = [[84, 96, 2.3], [196, 190, 1.75], [1004, 190, 1.75], [1116, 96, 2.3]]
    const lanterns = hanging.map(([x, drop, k]) => `<path d="M${x} 0V${drop}" stroke="rgba(236,200,130,.55)" stroke-width="1.6"/>
      <g transform="translate(${x} ${drop}) scale(${k})">${renderToStaticMarkup(h('svg', null, h(Lantern, { st: 'done' }))).replace(/^<svg>|<\/svg>$/g, '')}</g>`).join('')
    return { mosque: renderToStaticMarkup(h(Mosque, { p: 0.85 })), lanterns: `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${defs}${lanterns}</svg>` }
  } finally {
    await vite.close()
  }
}

/* file: رابط ملف في public/ · esc: تهريب النص */
export async function fajrHtml({ root, file, esc, sub, url }) {
  const { mosque, lanterns } = await art(root)
  const stars = starField(70).map((s) => `<i style="left:${s.x * 100}%;top:${s.y * 330}px;width:${1.6 + s.r * 2.6}px;height:${1.6 + s.r * 2.6}px;opacity:${0.3 + s.r * 0.6}"></i>`).join('')
  /* القناع من ملف file:// يحجبه المتصفح، فتُضمَّن المخطوطة في الصفحة */
  const title = 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(root, 'public/tools/fajr/title-stacked.svg')).toString('base64')
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<style>
  @font-face { font-family: Qomra; src: url('${file('fonts/qomra-bold.woff2')}') format('woff2'); font-weight: 550 1000; }
  * { margin: 0; box-sizing: border-box; }
  body { width: ${W}px; height: ${H}px; overflow: hidden; position: relative; font-family: Qomra, sans-serif; background: #050811; }
  .sky { position: absolute; inset: 0 0 66px; background: linear-gradient(180deg, #040916 0%, #0D1536 30%, #232C60 52%, #55497E 68%, #A56F7F 80%, #E39C6A 91%, #F9CF8E 100%); }
  .stars i { position: absolute; border-radius: 50%; background: #FBF3E0; }
  .glow { position: absolute; left: 270px; width: 660px; top: -40px; height: 470px; background: radial-gradient(closest-side, rgba(245,197,105,.20), rgba(245,197,105,.06) 55%, transparent); }
  .moon { position: absolute; top: 54px; left: 330px; filter: drop-shadow(0 0 14px rgba(246,227,180,.55)); }
  .title { position: absolute; left: 50%; top: 22px; width: 342px; height: ${Math.round(342 / (2272 / 1962))}px; transform: translateX(-50%); filter: drop-shadow(0 4px 14px rgba(2,4,12,.55)); }
  .title b { display: block; width: 100%; height: 100%; background: linear-gradient(180deg, #FFF4D2 6%, #F8D589 48%, #E9B257 80%, #D69A40);
    -webkit-mask: url('${title}') center / contain no-repeat; mask: url('${title}') center / contain no-repeat; }
  .sub { position: absolute; left: 0; right: 0; top: 326px; text-align: center; font-size: 44px; font-weight: 800; color: #FFF6E3; text-shadow: 0 2px 16px rgba(5,8,17,.9); }
  .mosque { position: absolute; left: 330px; width: 540px; bottom: 62px; }
  .mosque svg { display: block; width: 100%; height: auto; overflow: visible; }
  .lamps { position: absolute; inset: 0; }
  .foot { position: absolute; left: 0; right: 0; bottom: 0; height: 66px; background: #050811; display: grid; place-items: center; }
  .foot span { direction: ltr; font-size: 29px; font-weight: 800; color: #F5D184; letter-spacing: .01em; }
</style></head><body>
  <div class="sky"></div><div class="stars">${stars}</div><div class="glow"></div>
  <svg class="moon" width="62" height="62" viewBox="0 0 34 34"><path d="M20 4.5A12.5 12.5 0 1 0 29.5 22 10 10 0 1 1 20 4.5Z" fill="#F6E3B4"/></svg>
  <div class="mosque">${mosque}</div>
  <div class="foot"><span>${esc(url)}</span></div>
  <div class="lamps">${lanterns}</div>
  <div class="title"><b></b></div>
  <div class="sub">${esc(sub)}</div>
</body></html>`
}
