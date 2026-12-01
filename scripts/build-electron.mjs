// Bundles Electron main and preload to CommonJS with esbuild.
import { build, context } from 'esbuild';
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const watch = process.argv.includes('--watch');
// Single source of the repository: package.json "repository" (also used by electron-builder for publishing).
const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
const repoUrl = String(typeof pkg.repository === 'string' ? pkg.repository : pkg.repository?.url ?? '').replace(/\.git$/, '');

const options = {
  entryPoints: {
    main: join(root, 'electron', 'main.ts'),
    preload: join(root, 'electron', 'preload.ts'),
  },
  outdir: join(root, 'dist', 'electron'),
  outExtension: { '.js': '.cjs' },
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node22',
  external: ['electron'],
  define: { __NAILCUE_REPO_URL__: JSON.stringify(repoUrl) },
  sourcemap: true,
  logLevel: 'info',
};

if (watch) {
  const ctx = await context(options);
  await ctx.watch();
} else {
  await build(options);
}
