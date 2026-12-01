// Copies the MediaPipe WASM runtime and the model files into ui/public so Angular bundles them.
import { cpSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'ui', 'public', 'mediapipe');
mkdirSync(join(out, 'models'), { recursive: true });
cpSync(join(root, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm'), join(out, 'wasm'), { recursive: true });
const modelDir = join(root, 'assets', 'models');
if (!existsSync(modelDir)) {
  console.error('assets/models missing. Run "pnpm run models" first.');
  process.exit(1);
}
for (const f of readdirSync(modelDir).filter((n) => n.endsWith('.task'))) {
  cpSync(join(modelDir, f), join(out, 'models', f));
}
console.log('MediaPipe assets copied.');
