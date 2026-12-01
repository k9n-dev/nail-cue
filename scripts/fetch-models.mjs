// Developer/build-time only: downloads the MediaPipe model files once.
// This is the ONLY network code in the repository. It is never shipped and never run by the app.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'assets', 'models');
const sumsFile = join(dir, 'SHA256SUMS');
const base = 'https://storage.googleapis.com/mediapipe-models';
const models = {
  'hand_landmarker.task': `${base}/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task`,
  'face_landmarker.task': `${base}/face_landmarker/face_landmarker/float16/latest/face_landmarker.task`,
};

mkdirSync(dir, { recursive: true });
const known = {};
if (existsSync(sumsFile)) {
  for (const line of readFileSync(sumsFile, 'utf8').split('\n')) {
    const [hash, name] = line.trim().split(/\s+/);
    if (hash && name) known[name] = hash;
  }
}
const sha = (buf) => createHash('sha256').update(buf).digest('hex');

for (const [name, url] of Object.entries(models)) {
  const file = join(dir, name);
  if (existsSync(file)) {
    const actual = sha(readFileSync(file));
    if (known[name] && known[name] !== actual) {
      console.error(`Checksum mismatch for ${name}. Delete the file and rerun.`);
      process.exit(1);
    }
    known[name] = actual;
    continue;
  }
  console.log(`Downloading ${name} ...`);
  const res = await fetch(url);
  if (!res.ok) {
    console.error(`Download failed (${res.status}) for ${name}`);
    process.exit(1);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  const actual = sha(buf);
  if (known[name] && known[name] !== actual) {
    console.error(`Checksum mismatch for ${name}.`);
    process.exit(1);
  }
  writeFileSync(file, buf);
  known[name] = actual;
}
writeFileSync(sumsFile, Object.entries(known).map(([n, h]) => `${h}  ${n}`).join('\n') + '\n');
console.log('Models ready.');
