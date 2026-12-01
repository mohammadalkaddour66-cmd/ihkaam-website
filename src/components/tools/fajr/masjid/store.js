/* ══════════════════════════════════════════════════════════════════
   تخزين «رجال الفجر للمساجد» في المتصفح. مفتاح مستقل عن لوحات الأهل.
   مخزن خارجي يُقرأ بـuseSyncExternalStore: التوليد المسبق والتهيئة يريان null.
   لا شيء هنا يُرسَل إلى خادم.

   تخزينٌ تالف لا يُمحى: تُحفظ نسخته جانباً قبل أن يُكتب فوقه.
   ══════════════════════════════════════════════════════════════════ */
import { useSyncExternalStore } from 'react'
import { sanitizeCampaign } from '../../../../tools/fajr/masjid/core.js'

const KEY = 'ihkaam-fajr-masjid-v1'
/* role: 'manager' من أنشأ الحملة، و'supervisor' من استلم ملف مجموعته، و'solo' من يتفقّد وحده
   فيجمع بينهما بلا ملفات بين أجهزة. يحدّد ما يظهر من أزرار */
export const ROLES = ['manager', 'supervisor', 'solo']
const EMPTY = { campaign: null, group: null, backupAt: 0, role: 'manager', failed: false, corrupt: false }

function read() {
  let raw
  try {
    raw = localStorage.getItem(KEY)
    /* يُجرَّب الحفظ من البداية: متصفحٌ يمنعه يُنبَّه صاحبه قبل أن يسجّل أحداً */
    localStorage.setItem(`${KEY}-probe`, '1')
    localStorage.removeItem(`${KEY}-probe`)
  } catch {
    return { ...EMPTY, failed: true }
  }
  if (!raw) return EMPTY
  let saved = null
  let campaign = null
  try {
    saved = JSON.parse(raw)
    campaign = saved?.campaign ? sanitizeCampaign(saved.campaign) : null
  } catch { /* نص غير مقروء */ }
  if (!saved || (saved.campaign && !campaign)) {
    try { localStorage.setItem(`${KEY}-corrupt`, raw) } catch { /* لا مساحة */ }
    return { ...EMPTY, corrupt: true }
  }
  const role = ROLES.includes(saved.role) ? saved.role : 'manager'
  return { ...EMPTY, campaign, group: saved.group || null, backupAt: Number(saved.backupAt) || 0, role }
}

function write({ campaign, group, backupAt, role }) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ campaign, group, backupAt, role }))
    return true
  } catch {
    return false
  }
}

let cache
const listeners = new Set()
const emit = () => listeners.forEach((fn) => fn())

export function getMasjid() {
  cache ??= read()
  return cache
}

export function setMasjid(update) {
  const prev = getMasjid()
  const next = update(prev)
  if (next === prev) return
  cache = { ...next, failed: !write(next) }
  /* يطلب من المتصفح ألا يمحو التخزين عند ضيق المساحة؛ تجاهله لا يضر */
  if (!prev.campaign && next.campaign) navigator.storage?.persist?.().catch(() => {})
  emit()
}

/* يغيّر الحملة وحدها بدالّة من منطقها؛ وإن لم تغيّر شيئاً لم يُكتب شيء */
export function changeCampaign(fn) {
  setMasjid((s) => {
    if (!s.campaign) return s
    const campaign = fn(s.campaign)
    return campaign === s.campaign ? s : { ...s, campaign }
  })
}

function subscribe(fn) {
  listeners.add(fn)
  const sync = (e) => { if (e.key === KEY) { cache = read(); emit() } }
  window.addEventListener('storage', sync)
  return () => { listeners.delete(fn); window.removeEventListener('storage', sync) }
}

export const useMasjid = () => useSyncExternalStore(subscribe, getMasjid, () => null)

/* عدد (مجموعة، يوم) المسجّلة بعد آخر نسخة محفوظة: مبعث التذكير */
export function unsavedDates(campaign, backupAt) {
  const dates = new Set()
  for (const g of campaign.groups) {
    for (const [date, r] of Object.entries(g.days)) if (r.at > backupAt && r.s !== 'none') dates.add(date)
  }
  return dates.size
}
