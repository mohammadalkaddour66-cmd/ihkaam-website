// الأبطال إلى مولّد الشهادات: تُنقل الأسماء في ذاكرة التبويبة (sessionStorage) لا في الرابط،
// فلا تخرج أسماء الأطفال في عنوان. وتقرؤها أداة الشهادات حين يُفتح رابطها بـfrom=masjid.
import { liveGroups, standing, cleanText, LIMITS } from './core.js'

export const CERT_KEY = 'ihkaam-cert-import'
export const CERT_URL = '/tools/certificate?t=fajr&from=masjid'
/* دون سقف المولّد (200): ملف مئتي شهادة نحو 50 م.ب ودقيقة ونصف على حاسوب، فعلى الهاتف أثقل */
export const BATCH = 100
export const CERT_VARS = ['الأيام', 'المجموعة']

/* العدد منصوباً بعد الفعل، بتمييزه */
function daysText(n) {
  if (n === 1) return 'يوماً واحداً'
  if (n === 2) return 'يومين'
  const m = n % 100
  if (m >= 3 && m <= 10) return `${n} أيام`
  return m >= 11 ? `${n} يوماً` : `${n} يوم`
}

export function heroes(c, groupIds) {
  const wanted = groupIds ? new Set(groupIds) : null
  return liveGroups(c)
    .filter((g) => !wanted || wanted.has(g.id))
    .flatMap((g) => standing(c, g).rows.filter((r) => r.status === 'hero').map((r) => ({ name: r.kid.name, days: r.present, group: g.name })))
}

export const batches = (list) => Array.from({ length: Math.ceil(list.length / BATCH) }, (_, i) => list.slice(i * BATCH, (i + 1) * BATCH))

/* «صلّى الفجر» بأيامه هو، لا ادّعاء إتمامٍ لم يقع */
export function certPayload(c, list) {
  return {
    students: list.map((h) => ({ name: h.name, vars: { الأيام: daysText(h.days), المجموعة: h.group } })),
    m: `صلّى الفجر [الأيام] من أصل ${c.days}`,
    f: `صلّت الفجر [الأيام] من أصل ${c.days}`,
  }
}

/** يقرأ ما حُفظ للنقل ويفحصه، أو null */
export function readCertImport(raw) {
  try {
    const d = JSON.parse(raw || 'null')
    const students = (Array.isArray(d?.students) ? d.students : []).slice(0, BATCH)
      .map((s) => ({
        name: cleanText(s?.name, LIMITS.nameMax),
        vars: Object.fromEntries(CERT_VARS.map((k) => [k, cleanText(s?.vars?.[k], 90)]).filter(([, v]) => v)),
      }))
      .filter((s) => s.name)
    if (!students.length || typeof d.m !== 'string' || typeof d.f !== 'string') return null
    return { students, m: cleanText(d.m, 200), f: cleanText(d.f, 200) }
  } catch {
    return null
  }
}
