// Release-time only: fills version, repo and SHA-256 values into the packaging templates
// (Homebrew cask, Scoop manifest, winget manifests) from the release's SHA256SUMS file.
// No network access. Usage:
//   node scripts/render-packaging.mjs --target cask|scoop|winget --version 0.1.0 --sums SHA256SUMS --out <file|dir>
//   optional: --repo owner/name (default: package.json "repository"), --date YYYY-MM-DD (winget, default: today UTC)
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Installers whose hash the templates need: placeholder -> file name suffix after "NailCue-<version>-". */
const HASHED_FILES = {
  SHA256_MAC_ARM64: 'mac-arm64.dmg',
  SHA256_MAC_X64: 'mac-x64.dmg',
  SHA256_WIN_X64: 'win-x64.exe',
  SHA256_WIN_ARM64: 'win-arm64.exe',
};

/** Single-file targets. winget produces several files and is handled via the directory. */
const TARGETS = {
  cask: { dir: 'packaging/homebrew/Casks' },
  scoop: { dir: 'packaging/scoop' },
  winget: { dir: 'packaging/winget' },
};

/** Parses "<sha256>  <file>" lines (also "<sha256> *<file>"). Returns a map file -> lowercase hash. */
export function parseSums(text) {
  const sums = {};
  for (const line of text.split(/\r?\n/)) {
    const match = /^([0-9a-fA-F]{64})\s+\*?(\S.*)$/.exec(line.trim());
    if (match) sums[match[2]] = match[1].toLowerCase();
  }
  return sums;
}

/** Turns "https://github.com/o/r(.git)" into "o/r". Throws on anything else. */
export function repoFromUrl(url) {
  const match = /^https:\/\/github\.com\/([^/]+\/[^/]+?)(?:\.git)?\/?$/.exec(url);
  if (!match) throw new Error(`Cannot derive owner/repo from repository url: ${url}`);
  return match[1];
}

/** Values for every {{PLACEHOLDER}} used by the templates. */
export function buildValues({ version, repo, sums, date }) {
  if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`Not a stable version (x.y.z expected): ${version}`);
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error(`Not an owner/repo value: ${repo}`);
  const values = { VERSION: version, REPO: repo, RELEASE_DATE: date };
  for (const [key, suffix] of Object.entries(HASHED_FILES)) {
    const file = `NailCue-${version}-${suffix}`;
    if (!sums[file]) throw new Error(`SHA256SUMS has no entry for ${file}`);
    values[key] = sums[file];
  }
  return values;
}

/**
 * Replaces {{KEY}}; any unknown or leftover uppercase placeholder is an error.
 * Lowercase tokens such as Homebrew's {{appdir}} are passed through untouched.
 */
export function renderTemplate(template, values) {
  const out = template.replace(/\{\{([A-Z0-9_]+)\}\}/g, (_, key) => {
    if (!(key in values)) throw new Error(`Unknown placeholder {{${key}}}`);
    return values[key];
  });
  if (/\{\{[A-Z0-9_]*\}\}/.test(out)) throw new Error('Unresolved placeholder in rendered output');
  return out;
}

/** Renders all template files of one target. Returns [{ name, content }]. */
export function renderTarget({ target, version, repo, sumsText, date, templateRoot = root }) {
  const spec = TARGETS[target];
  if (!spec) throw new Error(`Unknown target: ${target} (use cask, scoop or winget)`);
  const values = buildValues({ version, repo, sums: parseSums(sumsText), date });
  const dir = join(templateRoot, spec.dir);
  return readdirSync(dir)
    .filter((name) => !name.startsWith('.'))
    .sort()
    .map((name) => ({ name, content: renderTemplate(readFileSync(join(dir, name), 'utf8'), values) }));
}

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i];
    if (!key?.startsWith('--') || argv[i + 1] === undefined) throw new Error(`Bad arguments near: ${key}`);
    args[key.slice(2)] = argv[i + 1];
  }
  return args;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  for (const required of ['target', 'version', 'sums', 'out']) {
    if (!args[required]) throw new Error(`Missing --${required}`);
  }
  const repo = args.repo ?? repoFromUrl(JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).repository.url);
  const files = renderTarget({
    target: args.target,
    version: args.version.replace(/^v/, ''),
    repo,
    sumsText: readFileSync(args.sums, 'utf8'),
    date: args.date ?? new Date().toISOString().slice(0, 10),
  });
  const out = resolve(args.out);
  if (args.target === 'winget') {
    mkdirSync(out, { recursive: true });
    for (const file of files) writeFileSync(join(out, file.name), file.content);
  } else {
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, files[0].content);
  }
  console.log(`Rendered ${args.target} for ${args.version} -> ${out}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
