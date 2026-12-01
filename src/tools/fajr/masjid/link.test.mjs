// رابط المجموعة: يحمل نص الملف نفسه، فيعود كما كان ويبقى تحقّقه.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCampaign, addGroup, addKids, setPresent, liveKids, findGroup } from './core.js'
import { encodeFile, decodeFile } from './file.js'
import { encodeHash, decodeHash } from './link.js'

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
