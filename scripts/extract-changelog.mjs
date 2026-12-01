// Release-time only: prints the CHANGELOG.md section of one version (the text below "## <version>"
// up to the next "## " heading) so the release workflow can use it as GitHub Release notes.
// Exit code 3 and no output when the version has no entry (the workflow then falls back to generated notes).
//   node scripts/extract-changelog.mjs --version 0.2.0 [--file CHANGELOG.md] [--out notes.md]
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Returns the trimmed section body for `version`, or null when missing or empty. */
export function extractChangelog(markdown, version) {
  const lines = markdown.split(/\r?\n/);
  const start = lines.findIndex((line) => line.trim() === `## ${version}`);
  if (start === -1) return null;
  const body = [];
  for (const line of lines.slice(start + 1)) {
    if (/^## /.test(line)) break;
    body.push(line);
  }
  const text = body.join('\n').trim();
  return text === '' ? null : text;
}

function arg(name) {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? undefined : process.argv[index + 1];
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const version = arg('version');
  if (!version) {
    console.error('Missing --version');
    process.exit(2);
  }
  let markdown = '';
  try {
    markdown = readFileSync(arg('file') ?? 'CHANGELOG.md', 'utf8');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  const entry = extractChangelog(markdown, version);
  if (entry === null) {
    console.error(`No CHANGELOG entry for ${version}`);
    process.exit(3);
  }
  const out = arg('out');
  if (out) writeFileSync(out, `${entry}\n`);
  else process.stdout.write(`${entry}\n`);
}
