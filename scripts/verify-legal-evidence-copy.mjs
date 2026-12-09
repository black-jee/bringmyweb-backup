import { createHash } from 'node:crypto';
import { open, realpath } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const referencePattern = /^[A-Za-z0-9_-]{8,120}$/;
const maxBytes = 64 * 1024 * 1024;

async function fingerprint(path) {
  const handle = await open(path, 'r');
  try {
    const before = await handle.stat({ bigint: true });
    if (!before.isFile() || before.size < 1n || before.size > BigInt(maxBytes)) throw new Error('Evidence must be a nonempty regular file of at most 64 MiB.');
    const hash = createHash('sha256');
    let bytes = 0;
    for await (const chunk of handle.createReadStream({ autoClose: false })) {
      bytes += chunk.length;
      if (bytes > maxBytes) throw new Error('Evidence exceeds the verification limit.');
      hash.update(chunk);
    }
    const after = await handle.stat({ bigint: true });
    if (BigInt(bytes) !== before.size || after.size !== before.size || after.mtimeNs !== before.mtimeNs || after.ctimeNs !== before.ctimeNs) throw new Error('Evidence changed during verification.');
    return { bytes, sha256: hash.digest('hex'), dev: before.dev, ino: before.ino };
  } finally { await handle.close(); }
}

export async function verifyEvidenceCopy({ original, downloaded, caseId, archiveReference, retainUntil, now = new Date() }) {
  if (!uuid.test(caseId || '') || !referencePattern.test(archiveReference || '')) throw new Error('Invalid case ID or opaque archive reference.');
  if (typeof retainUntil !== 'string' || !/(?:Z|[+-]\d{2}:\d{2})$/.test(retainUntil)) throw new Error('Retention deadline must include a timezone.');
  const due = new Date(retainUntil);
  if (!Number.isFinite(due.getTime()) || !Number.isFinite(now.getTime()) || due <= now) throw new Error('Approved retention deadline must be in the future.');
  if (await realpath(original) === await realpath(downloaded)) throw new Error('Use a separately downloaded archive copy.');
  const [a, b] = await Promise.all([fingerprint(original), fingerprint(downloaded)]);
  if (a.dev === b.dev && a.ino === b.ino) throw new Error('Use a separately downloaded archive copy, not a hard link.');
  if (a.bytes !== b.bytes || a.sha256 !== b.sha256) throw new Error('Archive copy does not match the original.');
  return { case_id: caseId, archive_reference: archiveReference, sha256: a.sha256, bytes: a.bytes, verified_at: now.toISOString(), retain_until: due.toISOString(), verification: 'local_original_download_match', deletion_authorized: false };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [original, downloaded, caseId, archiveReference, retainUntil, ...extra] = process.argv.slice(2);
  try {
    if (!original || !downloaded || !caseId || !archiveReference || !retainUntil || extra.length) throw new Error('Usage: node scripts/verify-legal-evidence-copy.mjs ORIGINAL DOWNLOADED CASE_UUID OPAQUE_REFERENCE RETAIN_UNTIL_ISO');
    console.log(JSON.stringify(await verifyEvidenceCopy({ original, downloaded, caseId, archiveReference, retainUntil }), null, 2));
  } catch {
    // Never disclose local paths, file names or evidence contents in failure output.
    console.error('Verification failed. Check the arguments, approved retention deadline, independent files and exact byte match. No deletion is authorized.');
    process.exitCode = 1;
  }
}
