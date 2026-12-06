/* إرسال ملف النقل: لوحة المشاركة في الهاتف (واتساب وغيره)، وإلا تنزيله. تُستدعى داخل ضغطة
   المستخدم نفسها، وإلا حجب المتصفح المشاركة. */
import { saveBlob } from '../../canvasKit.js'
import { encodeFile, fileName } from '../../../../tools/fajr/masjid/file.js'
import { waLink } from '../../../../tools/fajr/masjid/report.js'
import { todayStr } from '../../../../tools/quran/dates.js'
import { encodeHash } from '../../../../tools/fajr/masjid/link.js'
import { getMasjid, setMasjid } from './store.js'

/** يعيد 'shared' أو 'downloaded' أو 'cancelled' */
async function shareText(text, name) {
  const file = new File([text], name, { type: 'text/plain' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return 'shared'
    } catch (e) {
      if (e?.name === 'AbortError') return 'cancelled'
    }
  }
  saveBlob(file, name)
  return 'downloaded'
}

/** الحملة كلها (نسخة احتياطية)، أو مجموعة واحدة (لمشرفها) */
export async function sendCampaign(campaign, groupId) {
  const started = Date.now()
  const { role } = getMasjid()
  const live = campaign.groups.filter((g) => !g.del)
  /* ملف المشرف يُسمّى بمجموعته، فلا تصل المديرَ ملفاتٌ باسم واحد */
  const named = groupId || (role === 'supervisor' && live.length === 1 ? live[0].id : undefined)
  const result = await shareText(encodeFile(campaign, { groupId, role }), fileName(campaign, todayStr(), named))
  /* الملف الذي فيه كل المجموعات وحده يُعدّ نسخة احتياطية */
  const whole = !groupId || live.every((g) => g.id === groupId)
  if (result !== 'cancelled' && whole) setMasjid((s) => ({ ...s, backupAt: started }))
  return result
}

/* فوق هذا الطول يعود الإرسال ملفاً: رسالة واتساب تسع نحو 65 ألف حرف، ونترك هامشاً */
const LINK_MAX = 40_000

/* الملف نفسه (لمشرف أو للمدير) برابط يضغطه المستلم في واتساب فتفتح الأداة وتستلمه، بلا ملف ولا
   «تنزيلات» ولا منتقي ملفات: ملف .txt الصغير يُحفظ في مجلد واتساب الخاص ولا يجده المستلم.
   يعيد 'shared' أو 'opened' أو 'cancelled' (أو نتيجة الملف إن طال الرابط) */
async function sendLink(campaign, groupId, intro) {
  const started = Date.now()
  const { role } = getMasjid()
  const url = `${window.location.origin}/fajr/masjid${await encodeHash(encodeFile(campaign, { groupId, role }))}`
  if (url.length > LINK_MAX) return sendCampaign(campaign, groupId)
  const message = `${intro}\n\n${url}`
  let result = 'opened'
  if (navigator.share) {
    try {
      await navigator.share({ text: message })
      result = 'shared'
    } catch (e) {
      if (e?.name === 'AbortError') return 'cancelled'
    }
  }
  const live = campaign.groups.filter((g) => !g.del)
  if (!groupId || live.every((g) => g.id === groupId)) setMasjid((s) => ({ ...s, backupAt: started }))
  if (result === 'opened') window.location.href = waLink(message)
  return result
}

/** المدير ← مشرف: مجموعته */
export const sendGroupLink = (campaign, groupId) => sendLink(campaign, groupId,
  'مجموعتك في «رجال الفجر»:\nاضغط الرابط، فتفتح الأداة وتعرض مجموعتك، ثم اضغط «استلمها على هذا الجهاز»، أو «طبّق» إن كانت المجموعة عندك.')

/** المشرف ← المدير: تسجيله. يضغطه المدير على جواله فيُدمج */
export const sendReportLink = (campaign) => sendLink(campaign, undefined,
  'تفقّد مجموعتي في «رجال الفجر»:\nاضغط الرابط على جوالك، فتفتح الأداة، ثم اضغط «طبّق».')

export const SENT_TEXT = {
  opened: '',
  shared: 'أُرسل.',
  downloaded: 'هذا المتصفح لا يرسل الملف مباشرة، فنزل في «التنزيلات». أرفقه من هناك في واتساب.',
  cancelled: '',
}

/* رسالة الحضور نصّ، ورابط wa.me يفتح واتساب مباشرة. أما الطويلة (قائمة أسماء) فقد لا يسعها
   رابط، فيُسلَّم نصّها للوحة المشاركة. تُستدعى من ضغطة الرابط نفسها */
const LONG_LINK = 6000
export function shareLongReport(e, text) {
  const link = waLink(text)
  if (link.length <= LONG_LINK || !navigator.share) return
  e.preventDefault()
  navigator.share({ text }).catch((err) => { if (err?.name !== 'AbortError') window.location.href = link })
}
