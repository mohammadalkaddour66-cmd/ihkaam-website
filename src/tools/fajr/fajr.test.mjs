import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import {
  createKid, setDay, cellState, stats, endDate, editKid, milestoneFor, stationDays, stationLabel, isComeback, achievementLine, daysLabel, afterLabel, mergeKids, LIMITS,
  cleanGift, giftState, giftCanOpen, openGift, sanitizeKid,
} from './core.js'
import { playChime, soundStore, CHIMES } from './sound.js'
import { formatNumeric } from '../quran/dates.js'
import { encodeKids, decodeKids, buildLink, extractPayload } from './link.js'
import { onRequestPost, onRequestGet } from '../../../functions/api/fajr-count.js'

const kid = (over = {}) => createKid({ name: 'سعد', start: '2026-12-01', days: 14, id: 'abc123', ...over })
const TODAY = '2026-12-05' // اليوم الخامس (إزاحة 4)

test('الأيام القادمة مقفلة، واليوم والماضي يُعلَّمان', () => {
  let k = kid()
  assert.equal(cellState(k, 3, TODAY), 'missed')
  assert.equal(cellState(k, 4, TODAY), 'today')
  assert.equal(cellState(k, 5, TODAY), 'locked')
  assert.equal(setDay(k, 5, true, TODAY), k)
  assert.equal(setDay(k, 13, true, TODAY), k)
  assert.equal(setDay(k, -1, true, TODAY), k)
  k = setDay(setDay(k, 4, true, TODAY), 0, true, TODAY)
  assert.deepEqual(k.done, [0, 4])
  assert.equal(cellState(k, 4, TODAY), 'done')
  assert.deepEqual(setDay(k, 4, false, TODAY).done, [0])
})

test('قبل البداية كل شيء مقفل، وبعد النهاية كل الأيام تُعلَّم', () => {
  const k = kid()
  assert.equal(cellState(k, 0, '2026-11-30'), 'locked')
  assert.equal(setDay(k, 0, true, '2026-11-30'), k)
  assert.equal(stats(k, '2026-11-28').startsIn, 3)
  assert.equal(stats(k, '2026-12-14').ended, false)
  assert.equal(stats(k, '2026-12-15').ended, true)
  assert.deepEqual(setDay(k, 13, true, '2027-01-01').done, [13])
  assert.equal(endDate(k), '2026-12-14')
})

test('العدّاد لا السلسلة: اليوم الفائت لا يصفّر', () => {
  const k = kid({ done: [0, 1, 4] })
  assert.equal(stats(k, TODAY).done, 3)
  assert.equal(isComeback(k, 4), true)
  assert.equal(isComeback(kid({ done: [3, 4] }), 4), false)
  assert.equal(isComeback(kid({ done: [4] }), 4), false)
})

test('نص الشهادة صادق وسليم العدد', () => {
  assert.equal(achievementLine(1, 40), 'صلّى الفجر يوماً واحداً من أصل 40')
  assert.equal(achievementLine(2, 40), 'صلّى الفجر يومين من أصل 40')
  assert.equal(achievementLine(7, 40), 'صلّى الفجر 7 أيام من أصل 40')
  assert.equal(achievementLine(15, 40), 'صلّى الفجر 15 يوماً من أصل 40')
  assert.equal(achievementLine(105, 200), 'صلّى الفجر 105 أيام من أصل 200')
  assert.equal(achievementLine(100, 200), 'صلّى الفجر 100 يوم من أصل 200')
  assert.equal(achievementLine(40, 40), 'أتمّ صلاة الفجر 40 يوماً كاملة')
  assert.equal(achievementLine(7, 7), 'أتمّ صلاة الفجر 7 أيام كاملة')
  assert.equal(achievementLine(1, 1), 'أتمّ صلاة الفجر يوماً واحداً كاملاً')
  assert.equal(achievementLine(2, 2), 'أتمّ صلاة الفجر يومين كاملين')
  for (let d = 1; d < 40; d++) assert.ok(!achievementLine(d, 40).includes('أتمّ'))
  assert.equal(daysLabel(1), 'يوم واحد')
  assert.equal(daysLabel(100), '100 يوم')
  assert.equal(afterLabel(2), 'بعد يومين')
})

test('المحطات: كل واحدة مرة، والتمام أولاً', () => {
  assert.equal(milestoneFor(kid({ done: [0] })).key, 'first')
  assert.equal(milestoneFor(kid({ done: [0], cheered: ['first'] })), null)
  assert.equal(milestoneFor(kid({ done: [0, 1, 2, 3, 4, 5, 6] })).key, 'week')
  assert.equal(milestoneFor(kid({ days: 7, done: [0, 1, 2, 3, 4, 5, 6] })).key, 'complete')
  assert.equal(milestoneFor(kid({ days: 30, done: Array.from({ length: 15 }, (_, i) => i) })).key, 'half')
  assert.equal(milestoneFor(kid({ days: 30, done: [0, 1] })), null)
})

test('محطات المدة: كما حُدّدت للمدد الأربع', () => {
  assert.deepEqual(stationDays(7), [1, 3, 7])
  assert.deepEqual(stationDays(14), [1, 3, 7, 10, 14])
  assert.deepEqual(stationDays(30), [1, 3, 7, 15, 21, 30])
  assert.deepEqual(stationDays(40), [1, 3, 7, 14, 20, 30, 40])
  assert.deepEqual(stationDays(40).map((n) => stationLabel(n, 40)), ['أول فجر', '3 أيام', 'أسبوع', 'أسبوعان', 'نصف الطريق', '30 يوماً', 'التمام'])
  assert.equal(stationLabel(15, 30), 'نصف الطريق')
  assert.equal(stationLabel(7, 14), 'أسبوع')
})

test('محطات أي مدة مخصصة: تصاعدية بلا تكرار ولا فجوة مفرطة، وتنتهي بالتمام', () => {
  for (let T = 1; T <= LIMITS.maxDays; T++) {
    const s = stationDays(T)
    assert.equal(s.at(-1), T, `مدة ${T}`)
    assert.equal(s[0], 1)
    assert.ok(s.every((n, i) => i === 0 || n > s[i - 1]), `ترتيب ${T}: ${s}`)
    assert.ok(s.length <= 9, `عدد ${T}: ${s}`)
    /* أطول فاصل لا يتجاوز نحو أسبوعين حتى 60 يوماً، ولا ثلث المدة فيما بعدها */
    const gap = Math.max(...s.map((n, i) => n - (s[i - 1] ?? 0)))
    assert.ok(gap <= (T <= 60 ? 15 : Math.ceil(T / 3)), `فاصل ${T}: ${s}`)
  }
})

test('كل محطة تُحتفل عند بلوغها، والمشاركة للأسبوع والتمام وحدهما', () => {
  const upTo = (n, days) => kid({ days, done: Array.from({ length: n }, (_, i) => i) })
  const seen = Array.from({ length: 40 }, (_, i) => milestoneFor(upTo(i + 1, 40))).filter(Boolean)
  assert.deepEqual(seen.map((m) => m.key), ['first', 'three', 'week', 'd14', 'half', 'd30', 'complete'])
  assert.deepEqual(seen.filter((m) => m.share).map((m) => m.key), ['week', 'complete'])
  assert.equal(seen[3].title, 'أسبوعان مع الفجر')
})

test('تعديل البداية يُبقي الأيام على تواريخها', () => {
  const k = editKid(kid({ done: [0, 2] }), { start: '2026-11-29' })
  assert.deepEqual(k.done, [2, 4])
  assert.deepEqual(editKid(kid({ done: [0, 2] }), { start: '2026-12-02' }).done, [1])
  assert.deepEqual(editKid(kid({ done: [0, 10] }), { days: 7 }).done, [0])
})

test('الرابط الشخصي يعود بالبيانات نفسها', () => {
  const kids = [
    kid({ done: [0, 3, 13] }),
    createKid({ name: 'عبد الرحمن', start: '2026-11-20', days: 365, color: 3, id: '00000f', done: [0, 100, 364] }),
  ]
  const link = buildLink('https://ihkaam.app', kids)
  assert.match(link, /^https:\/\/ihkaam\.app\/fajr#p=[A-Za-z0-9_-]+$/)
  const back = decodeKids(extractPayload(new URL(link).hash))
  assert.deepEqual(back, kids)
})

test('الرابط قصير، والمقطوع أو المعبوث به يُرفض', () => {
  const three = ['سعد', 'عمر', 'أنس'].map((name, i) => createKid({ name, start: '2026-12-01', days: 40, id: `00000${i}`, done: [0, 1] }))
  const p = encodeKids(three)
  assert.ok(p.length < 120, `طول البيانات ${p.length}`)
  assert.equal(decodeKids(p.slice(0, -3)), null)
  assert.equal(decodeKids(p.slice(0, 10) + (p[10] === 'A' ? 'B' : 'A') + p.slice(11)), null)
  assert.equal(decodeKids('abcdefgh'), null)
  assert.equal(decodeKids(''), null)
  assert.equal(extractPayload('#faq'), null)
})

test('الدمج: رابط قديم لا يمحو الأحدث', () => {
  const local = [kid({ done: [0, 1, 2, 3] })]
  const old = [kid({ done: [0, 5] })]
  const m = mergeKids(local, old)
  assert.deepEqual(m.kids[0].done, [0, 1, 2, 3, 5])
  assert.deepEqual(m.changes.map((c) => [c.type, c.added]), [['days', 1]])
  assert.equal(mergeKids(local, [kid({ done: [1] })]).changes.length, 0)
})

test('الدمج: لوحة أُعيد إنشاؤها بالاسم والبداية نفسيهما لا تتكرر، والجديدة تُضاف حتى الحد', () => {
  const m = mergeKids([kid({ done: [0] })], [kid({ id: 'ffffff', done: [1] }), createKid({ name: 'عمر', start: '2026-12-01', days: 7, id: '111111' })])
  assert.equal(m.kids.length, 2)
  assert.deepEqual(m.kids[0].done, [0, 1])
  const full = Array.from({ length: LIMITS.maxKids }, (_, i) => kid({ id: `10000${i}`, name: `ط${i}` }))
  assert.equal(mergeKids(full, [kid({ id: '222222', name: 'زائد' })]).kids.length, LIMITS.maxKids)
})

/* ── «هدية البطل» ── */
test('الهدية اختيارية: تُنظَّف وتُقصّ عند 40 محرفاً، وبلا هدية لا بطاقة', () => {
  assert.equal(kid().gift, '')
  assert.equal(giftState(kid()), null)
  assert.equal(giftState(kid({ gift: '   ' })), null)
  assert.equal(kid({ gift: '  رحلة   إلى البحر ' }).gift, 'رحلة إلى البحر')
  assert.equal([...cleanGift('🚲'.repeat(60))].length, 40)
  assert.equal(cleanGift('ا'.repeat(60)).length, 40)
  /* لوحة محفوظة من قبل الحقل */
  const { gift: _, ...old } = kid({ done: [0] })
  assert.equal(sanitizeKid(old).gift, '')
  assert.equal(sanitizeKid({ ...old, gift: 7 }).gift, '')
})

test('الهدية تُفتح بإتمام أيام المدة كلها لا قبلها', () => {
  const k = kid({ days: 7, gift: 'دراجة', done: [0, 1, 2] })
  assert.deepEqual([giftState(k).left, giftState(k).open], [4, false])
  assert.equal(giftState(kid({ days: 7, gift: 'دراجة', done: [0, 1, 2, 3, 4, 5] })).open, false)
  const full = giftState(kid({ days: 7, gift: 'دراجة', done: [0, 1, 2, 3, 4, 5, 6] }))
  assert.deepEqual([full.left, full.open, full.progress], [0, true, 1])
})

test('تعديل اللوحة يغيّر الهدية أو يمحوها، وتعديل غيرها يُبقيها', () => {
  const k = kid({ gift: 'لعبة' })
  assert.equal(editKid(k, { name: 'عمر' }).gift, 'لعبة')
  assert.equal(editKid(k, { gift: 'دراجة' }).gift, 'دراجة')
  assert.equal(editKid(k, { gift: '' }).gift, '')
})

test('الرابط يحمل الهدية، ورابط بلا هدية يبقى على الصيغة القديمة', () => {
  const kids = [kid({ gift: 'رحلة 🚲 يحبها', done: [0, 1] }), createKid({ name: 'عمر', start: '2026-12-01', days: 40, id: '111111' })]
  assert.deepEqual(decodeKids(encodeKids(kids)), kids)
  const long = [kid({ gift: '🎁'.repeat(40) })]
  assert.deepEqual(decodeKids(encodeKids(long)), long)
  assert.equal(decodeKids(encodeKids(kids).slice(0, -4)), null)
  assert.equal(Buffer.from(encodeKids([kid()]), 'base64url')[0], 1)
  assert.equal(Buffer.from(encodeKids(kids), 'base64url')[0], 2)
})

test('رابط قديم صدر قبل حقل الهدية يُقرأ كما هو', () => {
  const old = 'AQKrwSMACd4ADgkgBtiz2LnYrwAADwMJ0wAoAwAAAAAT2LnYqNivINin2YTYsdit2YXZhiLU'
  const back = decodeKids(old)
  assert.deepEqual(back.map((k) => [k.name, k.days, k.done, k.gift]), [['سعد', 14, [0, 3, 13], ''], ['عبد الرحمن', 40, [0, 1], '']])
  assert.equal(encodeKids(back), old)
})

test('الدمج: هدية الرابط تُضاف حين لا هدية، ولا تحلّ محل هدية الجهاز', () => {
  const added = mergeKids([kid({ done: [0] })], [kid({ done: [0], gift: 'دراجة' })])
  assert.equal(added.kids[0].gift, 'دراجة')
  assert.deepEqual(added.changes.map((c) => c.type), ['gift'])
  const kept = mergeKids([kid({ done: [0], gift: 'لعبة' })], [kid({ done: [0, 1], gift: 'دراجة' })])
  assert.equal(kept.kids[0].gift, 'لعبة')
  assert.equal(mergeKids([kid({ gift: 'لعبة' })], [kid()]).changes.length, 0)
})

test('هامش السماح: بعد انتهاء المدة، أو بتعليم يومها الأخير، لولي الأمر فتح الهدية', () => {
  const k = kid({ days: 7, gift: 'دراجة', done: [0, 1, 2, 4, 5] }) // من 1 إلى 7 كانون الأول
  assert.equal(giftCanOpen(k, '2026-12-06'), false)
  assert.equal(giftCanOpen(k, '2026-12-07'), false) // اليوم الأخير ولم يُعلَّم بعد
  assert.equal(giftCanOpen({ ...k, done: [...k.done, 6] }, '2026-12-07'), true)
  assert.equal(giftCanOpen(k, '2026-12-08'), true)
  assert.equal(openGift(k, '2026-12-06'), k)
  const opened = openGift(k, '2026-12-08')
  assert.deepEqual([giftState(opened).open, giftState(opened).left], [true, 2])
  assert.equal(giftCanOpen(opened, '2026-12-08'), false)
  /* لا زر لمن لم يعلّم يوماً، ولا بلا هدية، ولا لمن أتمّ */
  assert.equal(giftCanOpen(kid({ days: 7, gift: 'دراجة' }), '2026-12-20'), false)
  assert.equal(giftCanOpen(kid({ days: 7, done: [0] }), '2026-12-20'), false)
  assert.equal(giftCanOpen(kid({ days: 7, gift: 'دراجة', done: [0, 1, 2, 3, 4, 5, 6] }), '2026-12-20'), false)
  /* والشهادة تبقى صادقة */
  assert.equal(achievementLine(opened.done.length, opened.days), 'صلّى الفجر 5 أيام من أصل 7')
})

test('فتح الهدية: يُحفظ وينتقل بالرابط والدمج، ويسقط إن تغيّر الوعد', () => {
  const opened = openGift(kid({ days: 7, gift: 'دراجة', done: [0, 1] }), '2026-12-09')
  assert.equal(sanitizeKid(JSON.parse(JSON.stringify(opened))).giftOpen, true)
  assert.equal(Buffer.from(encodeKids([opened]), 'base64url')[0], 3)
  const list = [opened, createKid({ name: 'عمر', start: '2026-12-01', days: 40, id: '111111' })]
  assert.deepEqual(decodeKids(encodeKids(list)), list)
  const m = mergeKids([{ ...opened, giftOpen: false }], [opened])
  assert.equal(m.kids[0].giftOpen, true)
  assert.deepEqual(m.changes.map((c) => [c.type, c.opened]), [['gift', true]])
  assert.equal(mergeKids([{ ...opened, gift: 'لعبة', giftOpen: false }], [opened]).kids[0].giftOpen, false)
  assert.equal(editKid(opened, { name: 'عمر' }).giftOpen, true)
  assert.equal(editKid(opened, { gift: 'لعبة' }).giftOpen, false)
  assert.equal(editKid(opened, { days: 14 }).giftOpen, false)
  assert.equal(editKid(opened, { gift: '' }).giftOpen, false)
})

test('التاريخ بالأرقام: يوم/شهر/سنة بلا أسماء أشهر', () => {
  assert.equal(formatNumeric('2026-05-01'), '1/5/2026')
  assert.equal(formatNumeric('2026-11-28'), '28/11/2026')
  assert.equal(formatNumeric('2027-01-06'), '6/1/2027')
})

/* ── الصوت: لا يُسمع أبداً خطأٌ منه ── */
test('الصوت: بلا دعم أو بمتصفح يمنعه لا خطأ، والمكتوم لا يعزف', () => {
  const before = globalThis.AudioContext
  try {
    delete globalThis.AudioContext
    assert.equal(playChime('day'), false)
    globalThis.AudioContext = class { constructor() { throw new Error('NotAllowedError') } }
    assert.equal(playChime('cheer'), false)
    const started = []
    const node = () => ({ connect() {}, gain: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, frequency: { setValueAtTime() {} }, start() { started.push(1) }, stop() {} })
    globalThis.AudioContext = class {
      state = 'suspended'
      currentTime = 0
      destination = {}
      resume() { return Promise.reject(new Error('blocked')) }
      createGain() { return node() }
      createOscillator() { return node() }
    }
    soundStore.setMuted(true)
    assert.equal(playChime('day'), false)
    assert.equal(started.length, 0)
    soundStore.setMuted(false)
    assert.equal(playChime('day'), true)
    assert.equal(started.length, CHIMES.day.length * 2)
    assert.equal(playChime('غير معروف'), false)
    assert.ok(CHIMES.cheer.length > CHIMES.day.length)
  } finally {
    globalThis.AudioContext = before
  }
})

/* العدّاد على SQLite حقيقي بواجهة D1 المستعملة فيه */
function fakeD1() {
  const db = new DatabaseSync(':memory:')
  return {
    prepare(sql) {
      let args = []
      const api = {
        bind(...a) { args = a; return api },
        async run() { db.prepare(sql).run(...args) },
        async all() { return { results: db.prepare(sql).all(...args) } },
      }
      return api
    },
  }
}
const post = (env, body, origin = 'https://ihkaam.app') =>
  onRequestPost({ env, request: new Request('https://ihkaam.app/api/fajr-count', { method: 'POST', body, headers: origin ? { Origin: origin } : {} }) })
const get = (env, query) => onRequestGet({ env, request: new Request(`https://ihkaam.app/api/fajr-count${query}`) })

test('العدّاد: ينشئ جدوله، ويعدّ أحداث القائمة وحدها', async () => {
  const env = { FAJR_DB: fakeD1(), FAJR_STATS_KEY: 'sirr' }
  assert.equal((await post(env, 'visit')).status, 204)
  assert.equal((await post(env, 'visit')).status, 204)
  assert.equal((await post(env, 'سعد')).status, 400)
  assert.equal((await post(env, 'constructor')).status, 400)
  assert.equal((await post(env, 'cert', 'https://evil.example')).status, 403)
  const { results } = await env.FAJR_DB.prepare('SELECT event, n FROM fajr_counts').all()
  assert.deepEqual(results.map((r) => [r.event, r.n]), [['visit', 2]])
  const page = await get(env, '?key=sirr')
  assert.equal(page.status, 200)
  assert.match(await page.text(), /زيارات الصفحة<\/td><td><b>2/)
})

test('العدّاد: بلا قاعدة لا يتعطل، والأرقام لا تُعرض بلا المفتاح', async () => {
  assert.equal((await post({}, 'visit')).status, 204)
  const env = { FAJR_DB: fakeD1(), FAJR_STATS_KEY: 'sirr' }
  assert.equal((await get(env, '')).status, 404)
  assert.equal((await get(env, '?key=x')).status, 404)
  assert.equal((await get({ FAJR_DB: fakeD1() }, '?key=')).status, 404)
})
