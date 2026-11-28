// عدّاد «رجال الفجر» المجهول — Cloudflare Pages Function على /api/fajr-count.
//
// يستقبل اسم حدثٍ واحداً من القائمة، ويزيد عدّاد (اليوم، الحدث) في قاعدة D1 مستقلة.
// لا يخزّن اسماً ولا عنوان IP ولا معرّف جهاز ولا أي نصٍّ من الزائر. ولا صلة له بقاعدة
// إحكام (Supabase).
//
// الإعداد في Cloudflare (docs/fajr-tool.md):
//   FAJR_DB         ربط D1 (إلزامي للعدّ؛ بدونه يردّ 204 ولا يعدّ)
//   FAJR_STATS_KEY  كلمة سرية لعرض الأرقام: /api/fajr-count?key=… (اختيارية)

export const EVENTS = {
  visit: 'زيارات الصفحة',
  inapp: 'منها من متصفح إنستغرام أو فيسبوك',
  board: 'لوحات أطفال أُنشئت',
  day: 'أيام عُلّمت',
  return: 'أجهزة عادت في يوم ثانٍ',
  complete: 'تحديات اكتملت',
  cert: 'شهادات صدرت',
  share: 'بطاقات مشاركة',
  print: 'بطاقات طباعة',
  backup: 'حفظ احتياطي (واتساب أو نسخ)',
  restore: 'استعادة من رابط',
}

const CREATE = 'CREATE TABLE IF NOT EXISTS fajr_counts (day TEXT NOT NULL, event TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, event))'
const BUMP = 'INSERT INTO fajr_counts (day, event, n) VALUES (?1, ?2, 1) ON CONFLICT (day, event) DO UPDATE SET n = n + 1'

/* اليوم بتوقيت دمشق (UTC+3) */
const today = () => new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10)

const empty = (status = 204) => new Response(null, { status })

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get('Origin')
  if (origin && origin !== new URL(request.url).origin) return empty(403)
  const event = (await request.text()).slice(0, 20)
  if (!Object.hasOwn(EVENTS, event)) return empty(400)
  if (!env.FAJR_DB) return empty()
  const bump = () => env.FAJR_DB.prepare(BUMP).bind(today(), event).run()
  try {
    await bump()
  } catch {
    /* أول استعمال: الجدول لم يُنشأ بعد */
    try {
      await env.FAJR_DB.prepare(CREATE).run()
      await bump()
    } catch (e) {
      console.error('fajr-count', e)
    }
  }
  return empty()
}

export async function onRequestGet({ request, env }) {
  const key = new URL(request.url).searchParams.get('key')
  if (!env.FAJR_DB || !env.FAJR_STATS_KEY || key !== env.FAJR_STATS_KEY) return empty(404)
  await env.FAJR_DB.prepare(CREATE).run()
  const { results } = await env.FAJR_DB.prepare('SELECT day, event, n FROM fajr_counts ORDER BY day DESC').all()
  return new Response(statsPage(results), {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Referrer-Policy': 'no-referrer' },
  })
}

/* القيم كلها من قاعدتنا: أحداث من القائمة، وتواريخ كتبناها، وأعداد */
function statsPage(rows) {
  const total = {}
  const days = new Map()
  for (const r of rows) {
    total[r.event] = (total[r.event] || 0) + r.n
    if (!days.has(r.day)) days.set(r.day, {})
    days.get(r.day)[r.event] = r.n
  }
  const keys = Object.keys(EVENTS)
  return `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>أرقام رجال الفجر</title>
<style>body{font-family:system-ui,sans-serif;background:#F8F5EC;color:#1A2E28;margin:0;padding:16px}h1{font-size:20px}table{border-collapse:collapse;background:#fff;width:100%;margin-bottom:20px}td,th{border:1px solid #E6DFCF;padding:8px 10px;text-align:right;font-size:14px;white-space:nowrap}th{background:#0B3B33;color:#F8F5EC}.s{overflow-x:auto}</style>
<h1>رجال الفجر: المجموع</h1>
<table>${keys.map((k) => `<tr><td>${EVENTS[k]}</td><td><b>${total[k] || 0}</b></td></tr>`).join('')}</table>
<h1>يوماً بيوم</h1>
<div class="s"><table><tr><th>اليوم</th>${keys.map((k) => `<th>${EVENTS[k]}</th>`).join('')}</tr>${[...days].map(([d, v]) => `<tr><td>${d}</td>${keys.map((k) => `<td>${v[k] || 0}</td>`).join('')}</tr>`).join('')}</table></div></html>`
}
