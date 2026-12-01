// اختبارات «رجال الفجر للمساجد»: الأيام الثلاث، وشرط البطل، وتنظيف الأسماء، والبحث، والملف، والدمج.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  createCampaign, editCampaign, addGroup, editGroup, removeGroup, addKids, renameKid, removeKid, setPresent, markAll, setOff,
  liveGroups, liveKids, findGroup, dayStatus, presentCount, unresolvedDays, standing, defaultDate, canRecord, endDate,
  sanitizeCampaign, mergeCampaign, mergeMany, deletedInFile, deletedInFiles, restoreDeleted, isForeign, LIMITS,
} from './core.js'
import { parseNames, searchKids, toLatinDigits } from './names.js'
import { encodeFile, decodeFile, fileName, fileRole } from './file.js'
import { dayReport, waLink } from './report.js'
import { heroes, batches, certPayload, readCertImport } from './certs.js'

let t = 1000
const tick = () => ++t
const START = '2026-12-01'
const day = (i) => new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10)

function setup({ days = 40, need = 35, names = ['أحمد علي', 'عمر خالد', 'يوسف حسن'] } = {}) {
  let c = createCampaign({ name: 'مسجد الإيمان', start: START, days, need }, tick())
  const g = addGroup(c, { name: 'الأشبال', supervisor: 'أبو محمد' }, tick())
  c = addKids(g.campaign, g.id, names, tick()).campaign
  const ids = liveKids(findGroup(c, g.id)).map((k) => k.id)
  return { c, gid: g.id, ids }
}
const group = (c, gid) => findGroup(c, gid)

test('اليوم ثلاث حالات: لم يُسجَّل، وسُجِّل، ولم يُعقد', () => {
  let { c, gid, ids } = setup()
  assert.equal(dayStatus(group(c, gid), day(0)), 'none')
  c = setPresent(c, gid, ids[0], day(0), true, tick())
  assert.equal(dayStatus(group(c, gid), day(0)), 'on')
  assert.equal(presentCount(group(c, gid), day(0)), 1)
  c = setPresent(c, gid, ids[0], day(0), false, tick())
  assert.equal(dayStatus(group(c, gid), day(0)), 'none', 'ضغطة أُلغيت لا تصير غياباً للجميع')
  c = setOff(c, gid, day(0), true, tick())
  assert.equal(dayStatus(group(c, gid), day(0)), 'off')
  assert.equal(setPresent(c, gid, ids[0], day(0), true, tick()), c, 'لا تعليم في يوم لم يُعقد')
  assert.equal(markAll(c, gid, day(0), tick()), c)
  c = setOff(c, gid, day(0), false, tick())
  assert.equal(dayStatus(group(c, gid), day(0)), 'none')
  c = markAll(c, gid, day(0), tick())
  assert.equal(presentCount(group(c, gid), day(0)), 3)
  assert.equal(markAll(c, gid, day(0), tick()), c, 'لا تغيير إن كان الكل حاضرين')
})

test('يوم بلا تسجيل لا يُحسب حضوراً لأحد، ويظهر في «لم تُسجَّل» حتى يُحسم', () => {
  let { c, gid, ids } = setup()
  c = setPresent(c, gid, ids[0], day(0), true, tick())
  c = setOff(c, gid, day(2), true, tick())
  assert.deepEqual(unresolvedDays(c, group(c, gid), day(3)), [day(1)], 'اليوم الجاري لا يُعدّ')
  assert.equal(standing(c, group(c, gid)).rows[1].present, 0)
  assert.equal(unresolvedDays(c, group(c, gid), day(99)).length, 38, 'بعد انتهاء الحملة تُعدّ أيامها كلها')
  assert.deepEqual(unresolvedDays(c, group(c, gid), '2026-11-20'), [])
})

test('شرط البطل: 35 من 40، ويوم «لم يُعقد» لا للطفل ولا عليه', () => {
  let { c, gid, ids } = setup()
  const [a, b] = ids
  for (let i = 0; i < 34; i++) c = setPresent(c, gid, a, day(i), true, tick())
  let s = standing(c, group(c, gid))
  assert.equal(s.required, 35)
  assert.equal(s.rows[0].status, 'going')
  assert.equal(s.rows[1].absent, 34)
  assert.equal(s.rows[1].status, 'out', 'تجاوز الغياب المسموح (5)')
  c = setPresent(c, gid, a, day(34), true, tick())
  assert.equal(standing(c, group(c, gid)).rows[0].status, 'hero')
  c = setOff(c, gid, day(35), true, tick())
  c = setOff(c, gid, day(36), true, tick())
  s = standing(c, group(c, gid))
  assert.equal(s.required, 33)
  assert.equal(s.rows[0].status, 'hero')
  /* خمس غيابات مسموحة تماماً */
  let d = setup()
  for (let i = 0; i < 6; i++) d.c = setPresent(d.c, d.gid, d.ids[1], day(i), true, tick())
  assert.equal(standing(d.c, group(d.c, d.gid)).rows[0].absent, 6)
  assert.equal(standing(d.c, group(d.c, d.gid)).rows[0].status, 'out')
  let e = setup()
  for (let i = 0; i < 5; i++) e.c = setPresent(e.c, e.gid, e.ids[1], day(i), true, tick())
  assert.equal(standing(e.c, group(e.c, e.gid)).rows[0].status, 'going')
  assert.ok(b)
})

test('التاريخ: يُسجَّل اليوم والماضي داخل المدة فقط', () => {
  const { c } = setup()
  assert.equal(endDate(c), '2027-01-09')
  assert.equal(defaultDate(c, '2026-11-01'), START)
  assert.equal(defaultDate(c, '2026-12-05'), '2026-12-05')
  assert.equal(defaultDate(c, '2027-03-01'), '2027-01-09')
  assert.equal(canRecord(c, '2026-12-05', '2026-12-05'), true)
  assert.equal(canRecord(c, '2026-12-06', '2026-12-05'), false)
  assert.equal(canRecord(c, '2026-11-30', '2026-12-05'), false)
})

test('الإعدادات تُقيَّد: المدة والشرط، والأيام خارج المدة تُهمل ولا تُمحى', () => {
  let { c, gid, ids } = setup()
  c = setPresent(c, gid, ids[0], day(20), true, tick())
  c = editCampaign(c, { days: 10, need: 99 }, tick())
  assert.equal(c.need, 10)
  assert.equal(standing(c, group(c, gid)).held, 0)
  c = editCampaign(c, { days: 40, need: 35, name: '  ' }, tick())
  assert.equal(c.name, 'مسجد الإيمان')
  assert.equal(standing(c, group(c, gid)).held, 1)
})

test('الأرقام ثابتة لا يُعاد استعمالها، والحدود تُحترم', () => {
  let { c, gid, ids } = setup()
  c = removeKid(c, gid, ids[2], tick())
  c = addKids(c, gid, ['زيد عمر'], tick()).campaign
  assert.deepEqual(liveKids(group(c, gid)).map((k) => k.n), [1, 2, 4])
  const many = addKids(c, gid, Array.from({ length: 120 }, (_, i) => `طفل ${'ابتثجحخدذر'[i % 10]}${i}`), tick())
  assert.equal(liveKids(group(many.campaign, gid)).length, LIMITS.maxKids)
  assert.equal(many.over, 23)
  c = renameKid(c, gid, ids[0], 'أحمد محمد علي', tick())
  assert.equal(liveKids(group(c, gid))[0].name, 'أحمد محمد علي')
  assert.equal(renameKid(c, gid, ids[0], '   ', tick()), c)
  c = editGroup(c, gid, { name: 'الفتيان' }, tick())
  assert.equal(group(c, gid).supervisor, 'أبو محمد')
  c = removeGroup(c, gid, tick())
  assert.equal(liveGroups(c).length, 0)
})

test('القائمة الملصوقة: ترقيم ورموز وعناوين وختم واتساب وأعمدة Excel', () => {
  const text = [
    'أسماء المجموعة:',
    '1- أحمد علي',
    '٢) عمر خالد ✅',
    '• يوسف حسن.',
    '   ',
    '[12/1, 5:03 AM] أبو محمد: زيد عمر',
    '3\tسعد إبراهيم\t10',
    '\u200f4. عبد الله 🌙',
    '——',
    '12',
    'أحمد علي',
  ].join('\n')
  const r = parseNames(text)
  assert.deepEqual(r.names, ['أحمد علي', 'عمر خالد', 'يوسف حسن', 'زيد عمر', 'سعد إبراهيم', 'عبد الله', 'أحمد علي'])
  assert.deepEqual(r.repeated, ['أحمد علي'])
  assert.deepEqual(parseNames('أحمد، عمر، زيد').names, ['أحمد', 'عمر', 'زيد'])
  assert.deepEqual(parseNames('احمد على', ['أحمد علي']).repeated, ['احمد على'])
  assert.equal([...parseNames('ا'.repeat(90)).names[0]].length, 48)
  assert.deepEqual(parseNames('').names, [])
})

test('البحث بالرقم عربياً ولاتينياً، وبأول أي جزء من الاسم', () => {
  const kids = [{ n: 1, name: 'أحمد علي' }, { n: 14, name: 'عمر الخطيب' }, { n: 4, name: 'إبراهيم أحمد' }, { n: 140, name: 'يوسف' }]
  assert.equal(toLatinDigits('١٤'), '14')
  assert.deepEqual(searchKids(kids, '١٤').map((k) => k.n), [14, 140])
  assert.deepEqual(searchKids(kids, '4').map((k) => k.n), [4])
  assert.deepEqual(searchKids(kids, 'احمد').map((k) => k.n), [1, 4])
  assert.deepEqual(searchKids(kids, 'خطيب').map((k) => k.n), [14])
  assert.deepEqual(searchKids(kids, 'ابر').map((k) => k.n), [4])
  assert.equal(searchKids(kids, '  ').length, 4)
  assert.equal(searchKids(kids, 'زز').length, 0)
})

test('ملف النقل: يعود كما هو، والمقطوع والمعدَّل والغريب يُرفض', () => {
  let { c, gid, ids } = setup()
  c = setPresent(c, gid, ids[0], day(0), true, tick())
  const g2 = addGroup(c, { name: 'الفتيان' }, tick())
  c = g2.campaign
  const text = encodeFile(c)
  assert.deepEqual(decodeFile(text), sanitizeCampaign(c))
  assert.deepEqual(decodeFile('\ufeff' + text.replace(/\n/g, '\r\n')), sanitizeCampaign(c))
  assert.equal(decodeFile(encodeFile(c, { groupId: gid })).groups.length, 1)
  assert.throws(() => decodeFile(text.slice(0, -20)), /ناقص/)
  assert.throws(() => decodeFile(text.replace('أحمد', 'احمد')), /ناقص/)
  assert.throws(() => decodeFile('مرحباً'), /ليس ملف/)
  assert.throws(() => decodeFile(''), /ليس ملف/)
  assert.equal(fileName(c, '2026-12-02', gid), 'رجال-الفجر-الأشبال-2026-12-02.txt')
})

test('القراءة تنقّي ولا تثق: قيم دخيلة تُهمل', () => {
  const { c, gid } = setup()
  const dirty = JSON.parse(JSON.stringify(c))
  dirty.groups[0].kids.push({ id: 'zz', n: 9, name: 'x' }, { id: 'abcdef0123', n: -1, name: 'سالب' }, null)
  dirty.groups[0].days = { bad: { s: 'on', p: [] }, [day(0)]: { s: 'what' }, [day(1)]: { s: 'on', p: [1, '<x>'], at: 'a' } }
  dirty.groups.push({ id: gid }, 5)
  const s = sanitizeCampaign(dirty)
  assert.equal(s.groups.length, 1)
  assert.equal(s.groups[0].kids.length, 3)
  assert.deepEqual(s.groups[0].days, { [day(1)]: { s: 'none', p: [], at: 0 } })
  assert.equal(sanitizeCampaign({ id: 'x' }), null)
  assert.equal(sanitizeCampaign(null), null)
})

test('الدمج: المدير يرسل المجموعة، والمشرف يسجّل، فيعود التسجيل إلى المدير', () => {
  let { c: manager, gid, ids } = setup()
  let sup = decodeFile(encodeFile(manager, { groupId: gid }))
  sup = setPresent(sup, gid, ids[0], day(0), true, tick())
  sup = addKids(sup, gid, ['حمزة سامر'], tick()).campaign
  const r = mergeCampaign(manager, decodeFile(encodeFile(sup)), tick())
  assert.equal(r.changed, true)
  assert.equal(r.summary.newDays, 1)
  assert.equal(r.summary.newKids, 1)
  assert.equal(presentCount(group(r.campaign, gid), day(0)), 1)
  assert.equal(liveKids(group(r.campaign, gid)).length, 4)
  const again = mergeCampaign(r.campaign, decodeFile(encodeFile(sup)), tick())
  assert.equal(again.changed, false, 'الملف نفسه مرتين لا يغيّر شيئاً')
})

test('الدمج: الأحدث يغلب، وملف قديم لا يمحو تسجيلاً أحدث ولا يعيد محذوفاً', () => {
  let { c, gid, ids } = setup()
  c = setPresent(c, gid, ids[0], day(0), true, tick())
  const old = decodeFile(encodeFile(c))
  c = setPresent(c, gid, ids[1], day(0), true, tick())
  c = removeKid(c, gid, ids[2], tick())
  c = setPresent(c, gid, ids[0], day(1), true, tick())
  const back = mergeCampaign(c, old, tick())
  assert.equal(back.changed, false)
  const forward = mergeCampaign(old, decodeFile(encodeFile(c)), tick())
  assert.equal(presentCount(group(forward.campaign, gid), day(0)), 2)
  assert.deepEqual(forward.summary.replacedDays, [], 'الإضافة ليست إلغاءً')
  assert.equal(forward.summary.addedDays, 1)
  assert.deepEqual(forward.summary.removedKids, ['يوسف حسن'])
  assert.equal(liveKids(group(forward.campaign, gid)).length, 2)
  /* إلغاء تسجيلٍ خاطئ ينتقل أيضاً */
  const cleared = setPresent(setPresent(c, gid, ids[0], day(1), false, tick()), gid, ids[1], day(1), false, tick())
  assert.equal(dayStatus(group(mergeCampaign(c, cleared, tick()).campaign, gid), day(1)), 'none')
})

test('الدمج: رقمان لطفلين أُضيفا على جهازين، فيُعاد ترقيم الوارد، وتستقرّ الأرقام بعدها', () => {
  const { c, gid } = setup()
  const a = addKids(c, gid, ['طفل المدير'], tick()).campaign
  const b = addKids(c, gid, ['طفل المشرف'], tick()).campaign
  const m = mergeCampaign(a, b, tick())
  assert.deepEqual(m.summary.renumbered, [{ group: 'الأشبال', name: 'طفل المشرف', n: 5 }])
  assert.deepEqual(liveKids(group(m.campaign, gid)).map((k) => k.n), [1, 2, 3, 4, 5])
  const back = mergeCampaign(b, m.campaign, tick())
  assert.deepEqual(liveKids(group(back.campaign, gid)).map((k) => [k.n, k.name]), liveKids(group(m.campaign, gid)).map((k) => [k.n, k.name]))
  assert.equal(group(back.campaign, gid).next, 6)
})

test('الدمج: مشرف أنشأ مجموعته على جواله وحده — يُسأل المدير قبل ضمّها', () => {
  const mine = setup().c
  let other = createCampaign({ name: 'مسجد الإيمان', start: START }, tick())
  const g = addGroup(other, { name: 'البراعم' }, tick())
  other = addKids(g.campaign, g.id, ['أنس', 'أنس'], tick()).campaign
  assert.equal(isForeign(mine, other), true)
  const m = mergeCampaign(mine, other, tick())
  assert.deepEqual(m.summary.newGroups, ['البراعم'])
  assert.equal(m.campaign.id, mine.id)
  assert.equal(liveGroups(m.campaign).length, 2)
  assert.deepEqual(m.summary.repeated, [{ group: 'البراعم', name: 'أنس' }])
  assert.equal(isForeign(m.campaign, other), false, 'بعد ضمّها لا يُسأل ثانية')
})

test('الدمج: إعدادات الحملة نفسها تنتقل إن كانت أحدث', () => {
  const { c } = setup()
  const newer = editCampaign(c, { need: 30 }, tick())
  const m = mergeCampaign(c, newer, tick())
  assert.equal(m.summary.settings, true)
  assert.equal(m.campaign.need, 30)
  assert.equal(mergeCampaign(newer, c, tick()).changed, false)
})

test('الاستعادة: ملف أقدم من الحذف لا يعيد المحذوف وحده، ويعيده ما يختاره المستخدم بتسجيله', () => {
  let { c, gid, ids } = setup()
  c = setPresent(c, gid, ids[0], day(0), true, tick())
  const backup = decodeFile(encodeFile(c))
  const noKid = removeKid(c, gid, ids[0], tick())
  assert.equal(mergeCampaign(noKid, backup, tick()).changed, false)
  const kidItems = deletedInFile(noKid, backup)
  assert.deepEqual(kidItems, [{ key: `${gid}/${ids[0]}`, gid, kid: ids[0], name: 'أحمد علي', group: 'الأشبال' }])
  assert.equal(restoreDeleted(noKid, [], tick()).campaign, noKid, 'بلا اختيار لا يعود شيء')
  const kidBack = restoreDeleted(noKid, kidItems, tick()).campaign
  assert.equal(liveKids(group(kidBack, gid)).length, 3)
  assert.equal(presentCount(group(kidBack, gid), day(0)), 1, 'يعود بتسجيله')
  assert.deepEqual(deletedInFile(kidBack, backup), [])
  /* الإعادة تنتقل إلى جهاز وصله الحذف */
  assert.equal(liveKids(group(mergeCampaign(noKid, kidBack, tick()).campaign, gid)).length, 3)

  const noGroup = removeGroup(noKid, gid, tick())
  const items = deletedInFile(noGroup, backup)
  assert.deepEqual(items.map((i) => i.key), [gid, `${gid}/${ids[0]}`])
  const onlyGroup = restoreDeleted(noGroup, [items[0]], tick()).campaign
  assert.equal(liveKids(group(onlyGroup, gid)).length, 2, 'المحذوف منفرداً يبقى محذوفاً ما لم يُختر')
  const kidToo = restoreDeleted(noGroup, [items[1]], tick()).campaign
  assert.equal(liveKids(group(kidToo, gid)).length, 3, 'اختيار الطفل يعيد مجموعته معه')
})

test('الاستعادة: حدّ المجموعة يُحترم، وملف أحدث من الحذف يتولاه الدمج', () => {
  let { c, gid, ids } = setup()
  const backup = decodeFile(encodeFile(c))
  c = removeKid(c, gid, ids[0], tick())
  const full = addKids(c, gid, Array.from({ length: LIMITS.maxKids }, (_, i) => `طفل جديد ${i}`), tick()).campaign
  const r = restoreDeleted(full, deletedInFile(full, backup), tick())
  assert.equal(r.over, 1)
  assert.equal(liveKids(group(r.campaign, gid)).length, LIMITS.maxKids)
  const newer = renameKid(backup, gid, ids[0], 'أحمد الكبير', tick())
  assert.deepEqual(deletedInFile(c, newer), [])
  assert.equal(liveKids(group(mergeCampaign(c, newer, tick()).campaign, gid)).length, 3)
})

test('دور الجهاز من الملف: ملف المجموعة لمشرف، والنسخة تعيد دور صاحبها', () => {
  const { c, gid } = setup()
  assert.equal(fileRole(encodeFile(c, { groupId: gid, role: 'manager' })), 'supervisor')
  assert.equal(fileRole(encodeFile(c, { role: 'manager' })), 'manager')
  assert.equal(fileRole('﻿' + encodeFile(c, { role: 'supervisor' })), 'supervisor')
  assert.equal(fileRole(encodeFile(c)), 'manager')
  assert.equal(fileRole(encodeFile(c, { role: 'solo' })), 'solo', 'نسخة من يتفقّد وحده تعيد دوره')
  assert.equal(fileRole('مرحباً'), 'manager')
})

test('رسالة واتساب بالعدد وأسماء الحاضرين وحدهم، وبلا رموز تعبيرية', () => {
  let { c, gid, ids } = setup()
  c = setPresent(c, gid, ids[2], day(14), true, tick())
  c = setPresent(c, gid, ids[0], day(14), true, tick())
  const r = dayReport(c, group(c, gid), day(14))
  assert.match(r, /فجر اليوم 15 من 40 \(15\/12\/2026\)/)
  assert.ok(r.endsWith('\n\nحضر 2 من 3:\n1. أحمد علي\n2. يوسف حسن'), 'الأسماء بترتيب أرقامها لا بترتيب الضغط')
  assert.doesNotMatch(r, /عمر خالد|\p{Extended_Pictographic}/u, 'الغائب لا يُذكر')
  const off = setOff(c, gid, day(1), true, tick())
  assert.match(dayReport(off, group(off, gid), day(1)), /لم يُعقد/)
  assert.ok(waLink(r).startsWith('https://wa.me/?text='))
})

test('عدة ملفات معاً: تُجمع المجموعات والأيام، ويومٌ في ملفين يُعدّ مرة', () => {
  let { c: manager, gid, ids } = setup()
  const second = addGroup(manager, { name: 'الفتيان' }, tick())
  manager = addKids(second.campaign, second.id, ['أنس', 'براء'], tick()).campaign
  const other = liveKids(group(manager, second.id)).map((k) => k.id)
  let a = decodeFile(encodeFile(manager, { groupId: gid }))
  a = setPresent(a, gid, ids[0], day(0), true, tick())
  const week1 = decodeFile(encodeFile(a))
  a = setPresent(a, gid, ids[1], day(0), true, tick())
  a = setPresent(a, gid, ids[0], day(1), true, tick())
  const week2 = decodeFile(encodeFile(a))
  const b = setPresent(decodeFile(encodeFile(manager, { groupId: second.id })), second.id, other[0], day(0), true, tick())
  for (const order of [[week1, week2, b], [b, week2, week1]]) {
    const m = mergeMany(manager, order, tick())
    assert.equal(m.changed, true)
    assert.equal(m.groups, 2)
    assert.equal(m.summary.newDays, 3)
    assert.deepEqual(m.summary.replacedDays, [])
    assert.equal(presentCount(group(m.campaign, gid), day(0)), 2)
    assert.equal(mergeMany(m.campaign, order, tick()).changed, false)
  }
  assert.equal(mergeMany(manager, [], tick()).campaign, manager)
})

test('عدة ملفات معاً: طفل أضافه المشرف يُعدّ مرة، والمحذوف يُعرض مرة', () => {
  const { c, gid, ids } = setup()
  const sup = decodeFile(encodeFile(addKids(c, gid, ['طفل المشرف'], tick()).campaign))
  const manager = addKids(c, gid, ['طفل المدير'], tick()).campaign
  const m = mergeMany(manager, [sup, sup], tick())
  assert.equal(m.summary.newKids, 1)
  assert.equal(m.summary.renumbered.length, 1)
  assert.equal(liveKids(group(m.campaign, gid)).length, 5)

  const file = decodeFile(encodeFile(c))
  const removed = removeKid(c, gid, ids[0], tick())
  const merged = mergeMany(removed, [file, file], tick()).campaign
  assert.deepEqual(deletedInFiles(removed, [file, file], merged).map((d) => d.name), ['أحمد علي'])
  /* ملف أحدث من الحذف يعيده الدمج، فلا يُعرض معه ملف أقدم */
  const newer = renameKid(file, gid, ids[0], 'أحمد الكبير', tick())
  const revived = mergeMany(removed, [file, newer], tick()).campaign
  assert.deepEqual(deletedInFiles(removed, [file, newer], revived), [])
})

test('الشهادات: الأبطال وحدهم، بأيامهم، دفعات من 100', () => {
  let { c, gid, ids } = setup({ days: 7, need: 5 })
  for (let i = 0; i < 5; i++) c = setPresent(c, gid, ids[0], day(i), true, tick())
  const list = heroes(c)
  assert.deepEqual(list, [{ name: 'أحمد علي', days: 5, group: 'الأشبال' }])
  assert.deepEqual(heroes(c, []), [])
  const p = certPayload(c, list)
  assert.equal(p.students[0].vars['الأيام'], '5 أيام')
  assert.equal(p.m, 'صلّى الفجر [الأيام] من أصل 7')
  assert.deepEqual(readCertImport(JSON.stringify(p)), p)
  assert.equal(readCertImport('x'), null)
  assert.equal(readCertImport(JSON.stringify({ students: [] })), null)
  assert.deepEqual(batches(Array.from({ length: 300 }, (_, i) => i)).map((b) => b.length), [100, 100, 100])
  assert.deepEqual(batches([]), [])
})

test('حملة كاملة بـ300 طفل: الملف صغير والدمج سريع', () => {
  let c = createCampaign({ name: 'مسجد كبير', start: START }, tick())
  for (let g = 0; g < 6; g++) {
    const add = addGroup(c, { name: `مجموعة ${g + 1}` }, tick())
    c = addKids(add.campaign, add.id, Array.from({ length: 50 }, (_, i) => `عبد الرحمن محمد الأحمد ${'ابجدهوزحطي'[g]}${'ابجدهوزحطي'[i % 10]}`), tick()).campaign
    for (let d = 0; d < 40; d++) c = markAll(c, add.id, day(d), tick())
  }
  const started = performance.now()
  const text = encodeFile(c)
  const m = mergeCampaign(sanitizeCampaign(c), decodeFile(text), tick())
  const s = liveGroups(c).map((g) => standing(c, g))
  assert.equal(m.changed, false)
  assert.equal(s.reduce((n, x) => n + x.rows.filter((r) => r.status === 'hero').length, 0), 300)
  assert.ok(text.length < 400_000, `حجم الملف ${text.length}`)
  assert.ok(performance.now() - started < 1500)
  /* ما يُحفظ في المتصفح أقل كثيراً من حصته */
  assert.ok(JSON.stringify(c).length < 400_000)
})
