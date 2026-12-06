// رابط المجموعة: يحمل نص الملف نفسه، فيعود كما كان ويبقى تحقّقه.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCampaign, addGroup, addKids, setPresent, liveKids, findGroup } from './core.js'
import { encodeFile, decodeFile } from './file.js'
import { encodeHash, decodeHash, readLinks } from './link.js'

const NAMES = Array.from({ length: 100 }, (_, i) => `محمد عبد الرحمن ${['الأحمد', 'الخالد', 'الحسن', 'العلي'][i % 4]} ${i}`)
function sample(daysDone) {
  let t = 1000
  let c = createCampaign({ name: 'مسجد الإيمان الكبير', start: '2026-12-01', days: 40, need: 35 }, ++t)
  const g = addGroup(c, { name: 'الأشبال', supervisor: 'أبو محمد' }, ++t)
  c = addKids(g.campaign, g.id, NAMES, ++t).campaign
  const ids = liveKids(findGroup(c, g.id)).map((k) => k.id)
  for (let d = 0; d < daysDone; d++) {
    const date = new Date(Date.UTC(2026, 11, 1 + d)).toISOString().slice(0, 10)
    for (const id of ids.filter((_, i) => (i + d) % 4)) c = setPresent(c, g.id, id, date, true, ++t)
  }
  return { c, gid: g.id }
}

test('رابط المجموعة يعود إلى الملف نفسه', async () => {
  const { c, gid } = sample(0)
  const text = encodeFile(c, { groupId: gid, role: 'manager' })
  const hash = await encodeHash(text)
  assert.ok(hash.startsWith('#g=z'))
  assert.equal(await decodeHash(hash), text)
  assert.equal(decodeFile(await decodeHash(hash)).groups.length, 1)
})

test('أحجام الرابط: مجموعة من 100 طفل، ثم بعد 40 يوماً من التفقّد', async () => {
  const fresh = (await encodeHash(encodeFile(sample(0).c, { groupId: sample(0).gid, role: 'manager' }))).length
  const full = sample(40)
  const back = (await encodeHash(encodeFile(full.c, { groupId: full.gid, role: 'supervisor' }))).length
  assert.ok(fresh < 6000, 'يسع رسالة واتساب')
  assert.ok(back < 30000, 'حتى بعد 40 يوماً يبقى دون حد رسالة واتساب (نحو 65 ألف حرف)')
})

test('ما ليس رابط مجموعة يُترك، والتالف يُرفض', async () => {
  assert.equal(await decodeHash(''), null)
  assert.equal(await decodeHash('#other'), null)
  await assert.rejects(decodeHash('#g=x123'))
  await assert.rejects(decodeHash('#g=zAAAA'))
  const hash = await encodeHash(encodeFile(sample(0).c))
  const broken = hash.slice(0, hash.length - 30)
  await assert.rejects(async () => decodeFile(await decodeHash(broken)))
})

/* ── استلام ما لُصق من واتساب ── */
const URL_BASE = 'https://ihkaam.app/fajr/masjid'
const message = (hash) => `تفقّد مجموعتي في «رجال الفجر»:\nاضغط الرابط على جوالك، فتفتح الأداة، ثم اضغط «طبّق».\n\n${URL_BASE}${hash}`
const report = async (days = 5) => { const { c, gid } = sample(days); const text = encodeFile(c, { groupId: gid, role: 'supervisor' }); return { text, hash: await encodeHash(text) } }
const insert = (s, what) => { const at = s.length - 400; return s.slice(0, at) + what + s.slice(at) }
const texts = async (input) => (await readLinks(input)).map((l) => l.text ?? 'ERROR')

test('الرسالة السليمة تُقرأ كما هي، بصيغتي z وr', async () => {
  const { text, hash } = await report()
  assert.deepEqual(await texts(message(hash)), [text])
  const raw = `#g=r${Buffer.from(text).toString('base64url')}`
  assert.deepEqual(await texts(message(raw)), [text])
})

test('مسافة أو سطر أو محرف خفي داخل الرمز لا يُفسده', async () => {
  const { text, hash } = await report()
  for (const junk of [' ', '\n', '\r\n  ', '\u00a0', '\u200f', '\u200e', '\u200b', '\u2068', '\u00ad', '%E2%80%8F', '%0A']) {
    assert.deepEqual(await texts(insert(message(hash), junk)), [text], JSON.stringify(junk))
  }
  assert.deepEqual(await texts(message(hash).replace('#g=z', '#g=z\n')), [text])
  assert.deepEqual(await texts(message(hash).replace(/(.{60})/g, '$1\n').replace('#g\n=', '#g=')), [text])
})

test('كلام بعد الرابط لا يدخل فيه', async () => {
  const { text, hash } = await report()
  for (const tail of [' ok', '\nthanks abu mohammad', ' \u200f شكراً', '\n[12:30] أبو محمد: تم']) {
    assert.deepEqual(await texts(message(hash) + tail), [text], tail)
  }
})

test('روابط لازقة ببعضها تُفصل، والمكرر مرة', async () => {
  const a = await report(2)
  const b = await report(3)
  assert.deepEqual(await texts(URL_BASE + a.hash + URL_BASE + b.hash), [a.text, b.text])
  assert.deepEqual(await texts(message(a.hash) + message(a.hash)), [a.text])
})

test('التالف يُذكر برقمه وطوله ولا يُسقط السليم', async () => {
  const a = await report(2)
  const b = await report(3)
  const cut = b.hash.slice(0, -500)
  const out = await readLinks(`${message(a.hash)}\n${message(cut)}`)
  assert.equal(out.length, 2)
  assert.equal(out[0].text, a.text)
  assert.equal(out[1].n, 2)
  assert.ok(out[1].error.includes(`${cut.length - 4} حرفاً`))
})

test('ما نقص أو تغيّر من رمزه لا يُقرأ أبداً', async () => {
  const { hash } = await report()
  const mid = Math.floor(hash.length / 2)
  const broken = [
    hash.slice(0, -1), hash.slice(0, -30), hash.slice(0, mid),
    hash.slice(0, mid) + hash.slice(mid + 1),
    hash.slice(0, mid) + (hash[mid] === 'A' ? 'B' : 'A') + hash.slice(mid + 1),
    hash.slice(0, mid) + '*' + hash.slice(mid),
    hash.slice(0, mid) + 'اقرأ المزيد' + hash.slice(mid),
  ]
  for (const bad of broken) {
    const out = await readLinks(message(bad))
    assert.equal(out.length, 1)
    assert.ok(out[0].error && out[0].text === undefined)
  }
})

test('نص بلا رابط لا يعطي شيئاً', async () => {
  for (const input of ['', 'مرحبا', '#g=', '#g=x123456', null]) assert.deepEqual(await readLinks(input), [])
})

test('متصفح بلا فك ضغط يُقال له ذلك', async () => {
  const { hash } = await report(1)
  const saved = globalThis.DecompressionStream
  globalThis.DecompressionStream = undefined
  try {
    assert.match((await readLinks(message(hash)))[0].error, /قديم/)
  } finally {
    globalThis.DecompressionStream = saved
  }
})
