import {createHash} from 'node:crypto';
import {existsSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const lock = 'spec-lock.json';
const refs = 'skills/craftime-figma-ui/references/';
const privateImages = new Set([
  'craft-buddy-ip/character-turnaround.png', 'craft-buddy-ip/action-studies.png',
  'felt-style/felt-bubbles.png', 'felt-style/felt-heart.png', 'felt-style/felt-star.png'
].map(file => refs + file));

function snapshot(dir) {
  const read = file => readFileSync(join(dir, file), 'utf8');
  const {name, version} = JSON.parse(read('plugin.json'));
  if (name !== 'craftime-design' || !version) throw Error('Invalid Craftime manifest');
  for (const file of ['.codex-plugin/plugin.json','.claude-plugin/plugin.json',
    'gemini-extension.json', refs + 'runtime.json']) {
    const meta = JSON.parse(read(file));
    if (meta.name !== name || meta.version !== version) throw Error('Release metadata mismatch in ' + file);
  }
  if (!read('assets/craftime-panel.html').includes('const CLIENT_VERSION = ' + JSON.stringify(version) + ';')) {
    throw Error('Rebuild the panel for ' + version);
  }
  const paths = ['CRAFTIME.md', 'server/index.mjs'];
  function walk(folder) {
    for (const item of readdirSync(join(dir, folder), {withFileTypes: true})) {
      const file = folder + '/' + item.name;
      if (item.isDirectory()) walk(file);
      else if (!item.isFile()) throw Error('Expected regular file at ' + file);
      else if (!privateImages.has(file) && item.name !== '.DS_Store') paths.push(file);
    }
  }
  walk('skills');
  const files = Object.fromEntries(paths.sort().map(file =>
    [file, createHash('sha256').update(readFileSync(join(dir, file))).digest('hex')]));
  return {name, version, files};
}

function compare(a, b, label) {
  const mismatches = [...new Set([...Object.keys(a.files), ...Object.keys(b.files)])]
    .filter(path => a.files[path] !== b.files[path]);
  if (a.name !== b.name || a.version !== b.version) mismatches.unshift('name/version');
  if (mismatches.length) throw Error(label + '\n' + mismatches.join('\n'));
}

export function verify(dir, peer) {
  const local = snapshot(dir);
  compare(JSON.parse(readFileSync(join(dir, lock), 'utf8')), local, 'Stale spec lock in ' + dir);
  if (peer) compare(local, verify(peer), 'Rule differences between packages');
  return local;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [arg, extra] = process.argv.slice(2);
  if (extra || (arg?.startsWith('-') && arg !== '--write')) {
    throw Error('Usage: node scripts/check-spec-sync.mjs [--write | path-to-second-package]');
  }
  if (arg === '--write') {
    const next = snapshot(root);
    const path = join(root, lock);
    if (existsSync(path)) {
      const prev = JSON.parse(readFileSync(path, 'utf8'));
      if (prev.version === next.version) compare(prev, next, 'Bump the release before changing rules');
    }
    writeFileSync(path, JSON.stringify(next, null, 2) + '\n');
  }
  const peer = arg && arg !== '--write' ? resolve(arg) : undefined;
  const result = verify(root, peer);
  console.log(result.name, result.version, Object.keys(result.files).length,
    peer ? 'matching files across both packages' : 'files verified against spec lock');
}
