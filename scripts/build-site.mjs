// Builds the GitHub Pages site: copies site/ to _site/, fills {{REPO_URL}} {{REPO}} {{VERSION}} {{SITE_URL}} in HTML,
// writes .nojekyll. Fails if any placeholder is unknown or left over. No network access.
// Usage: node scripts/build-site.mjs   (repo: GITHUB_REPOSITORY env, else package.json "repository")
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Turns "https://github.com/o/r(.git)" into "o/r". Throws on anything else. */
export function repoFromUrl(url) {
  const match = /^https:\/\/github\.com\/([^/]+\/[^/]+?)(?:\.git)?\/?$/.exec(url);
  if (!match) throw new Error(`Cannot derive owner/repo from repository url: ${url}`);
  return match[1];
}

/**
 * Values for the site placeholders. SITE_URL is the absolute site origin without trailing slash
 * (from package.json "homepage"), needed for absolute Open Graph URLs. Defaults to GitHub Pages.
 */
export function buildValues({ repo, version, siteUrl }) {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error(`Not an owner/repo value: ${repo}`);
  if (!/^\d+\.\d+\.\d+(?:-[\w.]+)?$/.test(version)) throw new Error(`Not a version: ${version}`);
  const [owner, name] = repo.split('/');
  const site = (siteUrl ?? `https://${owner}.github.io/${name}`).replace(/\/+$/, '');
  if (!/^https:\/\/[\w.-]+(?:\/[\w.-]+)*$/.test(site)) throw new Error(`Not an https site url: ${site}`);
  return { REPO: repo, REPO_URL: `https://github.com/${repo}`, VERSION: version, SITE_URL: site };
}

/** Replaces {{KEY}}; an unknown key is an error, and no placeholder may remain afterwards. */
export function substitute(text, values) {
  const out = text.replace(/\{\{([A-Z0-9_]+)\}\}/g, (_, key) => {
    if (!(key in values)) throw new Error(`Unknown placeholder {{${key}}}`);
    return values[key];
  });
  const left = /\{\{[^}]*\}\}/.exec(out);
  if (left) throw new Error(`Placeholder left over: ${left[0]}`);
  return out;
}

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* walk(path);
    else yield path;
  }
}

export function buildSite({ siteDir, outDir, values }) {
  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  cpSync(siteDir, outDir, { recursive: true });
  for (const file of walk(outDir)) {
    if (extname(file) !== '.html') continue;
    writeFileSync(file, substitute(readFileSync(file, 'utf8'), values));
  }
  writeFileSync(join(outDir, '.nojekyll'), '');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const repo = process.env.GITHUB_REPOSITORY || repoFromUrl(pkg.repository.url);
  const values = buildValues({ repo, version: pkg.version, siteUrl: pkg.homepage });
  buildSite({ siteDir: join(root, 'site'), outDir: join(root, '_site'), values });
  console.log(`Built _site/ for ${repo} v${pkg.version}`);
}
