import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, link, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { verifyEvidenceCopy } from '../../scripts/verify-legal-evidence-copy.mjs';

async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), 'bmw-legal-qa-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const original = join(dir, 'original.txt'), downloaded = join(dir, 'copy.txt');
  const bytes = 'Synthetic archive verification only.\n';
  await writeFile(original, bytes);
  await writeFile(downloaded, bytes);
  return { original, downloaded, caseId: '11111111-1111-4111-8111-111111111111', archiveReference: 'qa_reference_01', retainUntil: '2030-01-01T00:00:00Z', now: new Date('2026-12-09T00:00:00Z'), bytes };
}
test('matching separate copy returns metadata without file paths or deletion authority', async t => {
  const f = await fixture(t), r = await verifyEvidenceCopy(f);
  assert.equal(r.sha256, createHash('sha256').update(f.bytes).digest('hex'));
  assert.equal(r.bytes, Buffer.byteLength(f.bytes));
  assert.equal(r.deletion_authorized, false);
  assert.ok(!JSON.stringify(r).includes(f.original));
  assert.ok(!JSON.stringify(r).includes(f.bytes));
});
test('tampered same-size copy fails', async t => {
  const f = await fixture(t);
  await writeFile(f.downloaded, f.bytes.replace('Synthetic', 'Different'));
  await assert.rejects(verifyEvidenceCopy(f), /does not match/);
});
test('same file and hard link are not independent copies', async t => {
  const f = await fixture(t);
  await assert.rejects(verifyEvidenceCopy({ ...f, downloaded: f.original }), /separately downloaded/);
  await rm(f.downloaded);
  await link(f.original, f.downloaded);
  await assert.rejects(verifyEvidenceCopy(f), /hard link/);
});
test('invalid reference, missing timezone or elapsed retention fail', async t => {
  const f = await fixture(t);
  for (const bad of [{ caseId: 'bad' }, { archiveReference: 'person@example.com' }, { retainUntil: '2030-01-01' }, { retainUntil: '2020-01-01T00:00:00Z' }]) await assert.rejects(verifyEvidenceCopy({ ...f, ...bad }));
});
test('empty file fails', async t => {
  const f = await fixture(t);
  await writeFile(f.original, '');
  await writeFile(f.downloaded, '');
  await assert.rejects(verifyEvidenceCopy(f), /nonempty regular file/);
});
