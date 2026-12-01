// اختبارات إصلاحات 2026-12-01: مشرفان للمجموعة نفسها، وأعمدة Excel، والمكرر، والبحث، واستيراد الملفات.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  createCampaign, addGroup, addKids, setPresent, setOff, liveGroups, liveKids, findGroup, dayStatus, presentCount,
  sanitizeCampaign, mergeCampaign, mergeMany, ensurePool, moveKids, setNobody, standing, unresolvedDays, deletedInFile, regularCount, LIMITS, NO_GROUP,
} from './core.js'
import { parseNames, searchKids } from './names.js'
import { encodeFile, decodeFile } from './file.js'
import { readSheets, columnsOf, namesFrom, importNames } from './roster.js'
import { makeWorkbook } from '../../files/xlsx.js'

let t = 1000
const tick = () => ++t
const START = '2026-12-01'
const day = (i) => new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10)

function setup(names = ['أحمد علي', 'عمر خالد', 'يوسف حسن']) {
  let c = createCampaign({ name: 'مسجد الإيمان', start: START }, tick())
  const g = addGroup(c, { name: 'الأشبال' }, tick())
  c = addKids(g.campaign, g.id, names, tick()).campaign
  return { c, gid: g.id, ids: liveKids(findGroup(c, g.id)).map((k) => k.id) }
}
const group = (c, gid) => findGroup(c, gid)
const present = (c, gid) => [...group(c, gid).days[day(0)].p].sort()

/* ── مشرفان للمجموعة نفسها ── */
test('مشرفان في يوم واحد: تُجمع علاماتهما بأي ترتيب، ولا يمحو أحدهما الآخر', () => {
  const { c, gid, ids } = setup(['أ أحمد', 'ب باسم', 'ج جابر', 'د داود'])
  let a = setPresent(c, gid, ids[0], day(0), true, tick())
  a = setPresent(a, gid, ids[1], day(0), true, tick())
  let b = setPresent(c, gid, ids[2], day(0), true, tick())
  b = setPresent(b, gid, ids[3], day(0), true, tick())
  const files = [a, b].map((x) => decodeFile(encodeFile(x, { role: 'supervisor' })))
  for (const order of [files, [...files].reverse()]) {
    const m = mergeMany(c, order, tick())
    assert.equal(presentCount(group(m.campaign, gid), day(0)), 4)
    assert.deepEqual(m.summary.replacedDays, [])
    assert.equal(m.summary.newDays, 1)
    assert.equal(mergeMany(m.campaign, order, tick()).changed, false, 'الملفان ثانيةً لا يغيّران شيئاً')
  }
  /* واحداً بعد واحد */
  const one = mergeCampaign(c, files[0], tick()).campaign
  const two = mergeCampaign(one, files[1], tick())
  assert.equal(presentCount(group(two.campaign, gid), day(0)), 4)
  assert.equal(two.summary.addedDays, 1)
  assert.deepEqual(two.summary.replacedDays, [])
})

test('التصحيح اللاحق لطفلٍ يغلب، وملف أقدم لا يعيده ولا يمحو ما سجّله الآخر', () => {
  const { c, gid, ids } = setup()
  const first = setPresent(c, gid, ids[0], day(0), true, tick())
  const other = setPresent(c, gid, ids[1], day(0), true, tick())
  const manager = mergeMany(c, [first, other], tick()).campaign
  const fixed = setPresent(first, gid, ids[0], day(0), false, tick())
  const m = mergeCampaign(manager, decodeFile(encodeFile(fixed)), tick())
  assert.deepEqual(present(m.campaign, gid), [ids[1]])
  assert.deepEqual(m.summary.replacedDays, [{ group: 'الأشبال', date: day(0), from: { s: 'on', count: 2 }, to: { s: 'on', count: 1 } }])
  assert.equal(mergeCampaign(m.campaign, first, tick()).changed, false, 'الملف الأقدم لا يعيد ما صُحّح')
})

test('«لم يُعقد»: يلغي علامات الجهاز نفسه، ولا يمحو حضوراً سجّله مشرف لم يره', () => {
  const { c, gid, ids } = setup()
  const mine = setPresent(c, gid, ids[0], day(0), true, tick())
  const off = setOff(mine, gid, day(0), true, tick())
  const m = mergeCampaign(mine, off, tick())
  assert.equal(dayStatus(group(m.campaign, gid), day(0)), 'off')
  assert.equal(mergeCampaign(m.campaign, mine, tick()).changed, false)
  const other = setPresent(c, gid, ids[1], day(0), true, tick())
  for (const pair of [[off, other], [other, off]]) {
    const r = mergeMany(c, pair, tick()).campaign
    assert.equal(dayStatus(group(r, gid), day(0)), 'on')
    assert.deepEqual(present(r, gid), [ids[1]])
  }
  /* وإزالة آخر حاضر بعدها تعيده «لم يُسجَّل» لا «لم يُعقد» */
  let r = mergeMany(c, [off, other], tick()).campaign
  r = setPresent(r, gid, ids[1], day(0), false, tick())
  assert.equal(dayStatus(group(r, gid), day(0)), 'none')
})

test('ساعة متأخرة: تصحيح الجهاز أحدث من علامته السابقة دائماً', () => {
  const { c, gid, ids } = setup()
  const marked = setPresent(c, gid, ids[0], day(0), true, 9_000_000)
  const fixed = setPresent(marked, gid, ids[0], day(0), false, 100)
  assert.equal(dayStatus(group(mergeCampaign(marked, fixed, tick()).campaign, gid), day(0)), 'none')
})

test('سجلّ وملف بالصيغة السابقة (بلا وقت لكل طفل) يُقرآن ويُدمجان', () => {
  const { c, gid, ids } = setup()
  const old = JSON.parse(JSON.stringify(c))
  old.groups[0].days = { [day(0)]: { s: 'on', p: [ids[0]], at: 5000 }, [day(1)]: { s: 'off', p: [], at: 5000 } }
  const read = sanitizeCampaign(old)
  assert.deepEqual(group(read, gid).days[day(0)].t, [5000])
  assert.equal(dayStatus(group(read, gid), day(1)), 'off')
  const v1 = encodeFile(read).replace('{"v":2,', '{"v":1,')
  assert.equal(presentCount(group(decodeFile(v1), gid), day(0)), 1)
  assert.throws(() => decodeFile(v1.replace('{"v":1,', '{"v":3,')), /أحدث/)
  const added = setPresent(read, gid, ids[1], day(0), true, 6000)
  assert.equal(presentCount(group(mergeCampaign(read, added, tick()).campaign, gid), day(0)), 2)
})

test('«لم يحضر أحد»: يُحسب غياباً على الجميع، ويغلبه حضورٌ سجّله غيره، وينجو من الملف', () => {
  const { c, gid, ids } = setup()
  const none = setNobody(c, gid, day(0), true, tick())
  const g = group(none, gid)
  assert.equal(dayStatus(g, day(0)), 'on')
  assert.equal(presentCount(g, day(0)), 0)
  assert.deepEqual(standing(none, g).rows.map((r) => [r.present, r.absent]), [[0, 1], [0, 1], [0, 1]])
  assert.deepEqual(unresolvedDays(none, g, day(1)), [])
  const read = decodeFile(encodeFile(none))
  assert.equal(dayStatus(group(read, gid), day(0)), 'on')
  const m = mergeCampaign(c, read, tick())
  assert.equal(m.summary.newDays, 1)
  assert.equal(mergeCampaign(m.campaign, read, tick()).changed, false)
  /* مشرف ثانٍ سجّل حاضراً: يغلب الحضور بأي ترتيب */
  const other = setPresent(c, gid, ids[0], day(0), true, tick())
  for (const pair of [[none, other], [other, none]]) assert.equal(presentCount(group(mergeMany(c, pair, tick()).campaign, gid), day(0)), 1)
  /* الإلغاء يعيده «لم يُسجَّل»، ولا يعيده ملف أقدم */
  const undone = setNobody(none, gid, day(0), false, tick())
  assert.equal(dayStatus(group(undone, gid), day(0)), 'none')
  assert.equal(mergeCampaign(undone, none, tick()).changed, false)
  /* ضغطة على طفل ثم إلغاؤها لا تعيد الإعلان */
  let x = setPresent(none, gid, ids[0], day(0), true, tick())
  x = setPresent(x, gid, ids[0], day(0), false, tick())
  assert.equal(dayStatus(group(x, gid), day(0)), 'none')
  /* الأحدث من الإعلانين يغلب */
  const off = setOff(none, gid, day(0), true, tick())
  assert.equal(dayStatus(group(off, gid), day(0)), 'off')
  assert.equal(dayStatus(group(mergeCampaign(none, off, tick()).campaign, gid), day(0)), 'off')
  assert.equal(dayStatus(group(setNobody(off, gid, day(0), true, tick()), gid), day(0)), 'on')
})

/* ── الأسماء ── */
test('أعمدة Excel الملصوقة تُجمع بمسافة، وصفّ العناوين يُتخطّى', () => {
  assert.deepEqual(parseNames('أحمد\tالخطيب\nعمر\tالنجار').names, ['أحمد الخطيب', 'عمر النجار'])
  assert.deepEqual(parseNames('الاسم\tالكنية\nأحمد\tالعمر').names, ['أحمد العمر'])
  assert.deepEqual(parseNames('1\tأحمد\tمحمد\tالخطيب\t10\tذكر').names, ['أحمد محمد الخطيب'])
  assert.deepEqual(parseNames('2\tيوسف حسن\tالصف 4').names, ['يوسف حسن'])
  assert.deepEqual(parseNames('الاسم\nأحمد علي').names, ['أحمد علي'])
})

test('الجدد وحدهم: المكرر يُفصل ولو اختلفت المسافة أو الهمزة', () => {
  const r = parseNames('عبدالله سالم\nأمين\nجديد أول\nجديد أول', ['عبد الله سالم', 'امين'])
  assert.deepEqual(r.fresh, ['جديد أول'])
  assert.equal(r.repeated.length, 3)
  assert.equal(r.names.length, 4)
})

test('البحث: المسافة في «عبد الله»، والهمزات، وأشكال PDF', () => {
  const kids = ['عبد الله سالم', 'عبدالرحمن درويش', 'محمد أمين', 'مؤمن رائد', 'سعد نورالدين', 'ﺑﻼﻝ ﺣﻤﺪﺍﻥ'].map((name, i) => ({ n: i + 1, name }))
  const find = (q) => searchKids(kids, q).map((k) => k.n)
  assert.deepEqual(find('عبدالله'), [1])
  assert.deepEqual(find('عبد الله'), [1])
  assert.deepEqual(find('عبد الرحمن'), [2])
  assert.deepEqual(find('عبدالرحمن'), [2])
  assert.deepEqual(find('عبد'), [1, 2])
  assert.deepEqual(find('الله'), [1])
  assert.deepEqual(find('امين'), [3])
  assert.deepEqual(find('إيمن'), [])
  assert.deepEqual(find('مومن'), [4])
  assert.deepEqual(find('رايد'), [4])
  assert.deepEqual(find('نور الدين'), [5])
  assert.deepEqual(find('بلال'), [6])
})

/* ── استيراد Excel: الأسماء وحدها ── */
test('Excel: كل الأوراق تُقرأ، والأعمدة تُختار بترتيبها، والصف الأول عناوين باختيار', async () => {
  const bytes = makeWorkbook([
    { name: 'فارغة', rows: [] },
    { name: 'الطلاب', rows: [['م', 'الاسم', 'الكنية', 'المجموعة'], [1, 'أحمد', 'علي', 'الأشبال'], [], [2, 'محمد', '', 'البراعم']] },
    { name: 'ملاحظات', rows: [['يرجى الحضور']] },
  ])
  const sheets = await readSheets(new File([bytes], 'x.xlsx'))
  assert.deepEqual(sheets.map((x) => x.name), ['الطلاب', 'ملاحظات'])
  const rows = sheets[0].rows
  assert.deepEqual(columnsOf(rows).map((c) => [c.at, c.first]), [[0, 'م'], [1, 'الاسم'], [2, 'الكنية'], [3, 'المجموعة']])
  assert.deepEqual(namesFrom(rows, [], true), [], 'بلا عمود مختار لا أسماء')
  assert.deepEqual(namesFrom(rows, [1], true), ['أحمد', 'محمد'])
  assert.deepEqual(namesFrom(rows, [1, 2], true), ['أحمد علي', 'محمد'])
  assert.deepEqual(namesFrom(rows, [2, 1], true), ['علي أحمد', 'محمد'])
  assert.deepEqual(namesFrom([['زيد عمر'], ['أنس']], [0], false), ['زيد عمر', 'أنس'])
  assert.deepEqual(namesFrom([['زيد عمر'], ['أنس']], [0], true), ['أنس'])
})

test('استيراد: المدير إلى «بلا مجموعة»، ومن يتفقّد وحده إلى مجموعته، والمكرر يُتجاهل', () => {
  const { c, gid } = setup()
  const a = importNames(c, ['احمد علي', 'جديد أول', 'جديد أول', 'جديد ثان'], {}, tick())
  assert.deepEqual([a.added, a.dupes, a.over, a.title], [2, 2, 0, NO_GROUP])
  assert.equal(findGroup(a.campaign, a.gid).pool, true)
  const again = importNames(a.campaign, ['جديد أول', 'جديد ثالث'], {}, tick())
  assert.equal(again.gid, a.gid, 'لا تُنشأ ثانية')
  assert.deepEqual([again.added, again.dupes], [1, 1])
  assert.equal(importNames(again.campaign, ['جديد ثان'], {}, tick()).campaign, again.campaign)
  const solo = importNames(c, ['جديد أول'], { solo: true, current: gid }, tick())
  assert.deepEqual([solo.gid, liveKids(findGroup(solo.campaign, gid)).length, liveGroups(solo.campaign).length], [gid, 4, 1])
  /* «بلا مجموعة» تسع أكثر من مجموعة، ولا تُعدّ من حدّ المجموعات */
  const many = Array.from({ length: 150 }, (_, i) => `طالب ${'ابتثجحخدذرزسشصضطظ'[i % 17]}${'ابتثجحخدذر'[Math.floor(i / 17)]}`)
  const big = importNames(c, many, {}, tick())
  assert.deepEqual([big.added, big.over], [150, 0])
  assert.equal(regularCount(big.campaign.groups), 1)
  assert.equal(liveKids(findGroup(decodeFile(encodeFile(big.campaign)), big.gid)).length, 150)
  assert.deepEqual(unresolvedDays(big.campaign, findGroup(big.campaign, big.gid), day(5)), [], 'لا يُطالَب بتفقّدها')
  assert.equal(importNames(c, many, { solo: true, current: gid }, tick()).over, 150 - (LIMITS.maxKids - 3))
})

test('ملف xls قديم أو فارغ أو ملف الأداة يُرفض برسالة', async () => {
  await assert.rejects(readSheets(new File([new Uint8Array([0xd0, 0xcf, 0x11, 0xe0])], 'x.xls')), /القديمة/)
  await assert.rejects(readSheets(new File([''], 'x.csv')), /فارغ/)
  await assert.rejects(readSheets(new File([encodeFile(setup().c)], 'x.txt')), /من الأداة/)
})

/* ── النقل بين المجموعات ── */
test('النقل: دفعة إلى مجموعة، و«بلا مجموعة» تزول متى فرغت، ولا يُعرض المنقول كمحذوف', () => {
  const start = setup()
  const a = importNames(start.c, ['باسم', 'جابر'], {}, tick())
  const ids = liveKids(findGroup(a.campaign, a.gid)).map((k) => k.id)
  const r = moveKids(a.campaign, a.gid, ids, start.gid, day(0), tick())
  assert.deepEqual([r.moved, r.left], [2, 0])
  assert.deepEqual(liveKids(findGroup(r.campaign, start.gid)).map((k) => k.n), [1, 2, 3, 4, 5])
  assert.equal(findGroup(r.campaign, a.gid), null)
  assert.deepEqual(deletedInFile(r.campaign, a.campaign), [], 'ملف أقدم لا يعرضهم محذوفين')
  const merged = mergeCampaign(r.campaign, a.campaign, tick())
  assert.equal(liveGroups(merged.campaign).length, 1)
  assert.equal(liveKids(findGroup(merged.campaign, start.gid)).length, 5)
})

test('النقل بعد التفقّد: لا يضيع حضور، ولو وصل ملف مشرف المجموعة القديمة بعده', () => {
  const { c, gid, ids } = setup()
  const second = addGroup(c, { name: 'الفتيان' }, tick())
  let base = addKids(second.campaign, second.id, ['سعد'], tick()).campaign
  const other = liveKids(findGroup(base, second.id))[0].id
  for (const d of [0, 1, 2]) {
    base = setPresent(base, gid, ids[0], day(d), true, tick())
    base = setPresent(base, second.id, other, day(d), true, tick())
  }
  const moved = moveKids(base, gid, [ids[0]], second.id, day(3), tick()).campaign
  const row = (x, g, id) => standing(x, findGroup(x, g)).rows.find((r) => r.kid.id === id)
  assert.deepEqual([row(moved, second.id, ids[0]).present, row(moved, second.id, ids[0]).absent], [3, 0])
  /* بعد النقل يُحكم بسجلّ مجموعته الجديدة */
  const later = setPresent(moved, second.id, other, day(3), true, tick())
  assert.deepEqual([row(later, second.id, ids[0]).present, row(later, second.id, ids[0]).absent], [3, 1])
  /* مشرف المجموعة القديمة لم يعلم بالنقل، وسجّله حاضراً */
  const stale = setPresent(base, gid, ids[0], day(4), true, tick())
  const m = mergeCampaign(later, decodeFile(encodeFile(stale, { groupId: gid, role: 'supervisor' })), tick()).campaign
  assert.equal(row(m, second.id, ids[0]).present, 4)
  assert.equal(liveKids(findGroup(m, gid)).length, 2, 'لا يعود إلى القديمة')
  /* والمسار ينجو من الملف */
  assert.equal(row(decodeFile(encodeFile(m)), second.id, ids[0]).present, 4)
  /* جهاز مشرف القديمة يستلم ملفها بعد النقل: ينتقل لا يُحذف */
  const got = mergeCampaign(base, decodeFile(encodeFile(moved, { groupId: gid })), tick())
  assert.deepEqual([got.summary.movedKids.length, got.summary.removedKids.length], [1, 0])
})

test('النقل: تصحيح خطأ في اليوم نفسه، والعودة، وحدّ المجموعة', () => {
  const { c, gid, ids } = setup()
  const b = addGroup(c, { name: 'ب' }, tick())
  const x = setPresent(b.campaign, gid, ids[0], day(0), true, tick())
  const there = moveKids(x, gid, [ids[0]], b.id, day(2), tick()).campaign
  const back = moveKids(there, b.id, [ids[0]], gid, day(2), tick()).campaign
  const k = liveKids(findGroup(back, gid)).find((r) => r.id === ids[0])
  assert.equal(k.n, 1, 'يستعيد رقمه')
  assert.deepEqual(k.from, [[gid, day(2)]])
  assert.equal(liveKids(findGroup(back, b.id)).length, 0)
  assert.equal(standing(back, findGroup(back, gid)).rows.find((r) => r.kid.id === ids[0]).present, 1)
  const full = addKids(b.campaign, b.id, Array.from({ length: 99 }, (_, i) => `طفل ${i}`), tick()).campaign
  const r = moveKids(full, gid, ids, b.id, day(0), tick())
  assert.deepEqual([r.moved, r.left], [1, 2])
  assert.equal(ensurePool(c, tick()).campaign.groups.length, 2)
})
