// ملف النقل بين الأجهزة (المدير والمشرفين، والنسخة الاحتياطية): نص .txt فيه سطر تعريف ثم JSON
// ببصمة تحقّق، فالملف المقطوع أو المعدَّل يُرفض ولا يُقرأ ناقصاً. ليس تشفيراً: من يملك الملف
// يقرأ ما فيه. ونصّيّ عمداً: متصفحات الهاتف لا تسمح بمشاركة كل أنواع الملفات.
import { sanitizeCampaign } from './core.js'

const MAGIC = 'IHKAAM-FAJR-MASJID'
/* 2: وقت الحضور لكل طفل. وتُقرأ ملفات 1 */
const VERSION = 2
const MAX_CHARS = 12_000_000

function checksum(text) {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0
  return h.toString(16)
}

/** groupId: مجموعة واحدة (لمشرفها)، وبدونه الحملة كلها. role: دور الجهاز المرسِل */
export function encodeFile(campaign, { groupId, role } = {}) {
  const data = groupId ? { ...campaign, groups: campaign.groups.filter((g) => g.id === groupId) } : campaign
  const body = JSON.stringify(data)
  const kind = groupId ? 'group' : 'full'
  return `${MAGIC}\n${JSON.stringify({ v: VERSION, kind, role, sum: checksum(body), body })}\n`
}

export function fileName(campaign, today, groupId) {
  const group = groupId && campaign.groups.find((g) => g.id === groupId)
  const label = (group ? group.name : campaign.name).replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '') || 'نسخة'
  return `رجال-الفجر-${label}-${today}.txt`
}

const BROKEN = 'الملف ناقص أو تغيّر. اطلب إرساله من جديد كما هو.'

const strip = (text) => String(text ?? '').replace(/^\ufeff/, '').trim()

/** دور من يستلم الملف على جهاز فارغ: ملف المجموعة لمشرفها، والنسخة الاحتياطية تعيد دور صاحبها */
export function fileRole(text) {
  try {
    const { kind, role } = JSON.parse(strip(text).slice(MAGIC.length))
    if (kind === 'group' || role === 'supervisor') return 'supervisor'
    return role === 'solo' ? 'solo' : 'manager'
  } catch {
    return 'manager'
  }
}

/** يعيد الحملة، أو يرمي خطأً برسالة عربية */
export function decodeFile(text) {
  const raw = strip(text)
  if (!raw.startsWith(MAGIC)) throw new Error('هذا ليس ملف «رجال الفجر». اختر الملف الذي أرسلته الأداة.')
  if (raw.length > MAX_CHARS) throw new Error('الملف أكبر من المعتاد، ولم يُقرأ.')
  let data
  try {
    const { v, sum, body } = JSON.parse(raw.slice(MAGIC.length))
    if (v !== 1 && v !== VERSION) throw new Error('version')
    if (checksum(body) !== sum) throw new Error('sum')
    data = JSON.parse(body)
  } catch (e) {
    if (e.message === 'version') throw new Error('هذا الملف من نسخة أحدث من الأداة. حدّث الصفحة وأنت متصل ثم أعد المحاولة.', { cause: e })
    throw new Error(BROKEN, { cause: e })
  }
  const campaign = sanitizeCampaign(data)
  if (!campaign) throw new Error(BROKEN)
  return campaign
}
