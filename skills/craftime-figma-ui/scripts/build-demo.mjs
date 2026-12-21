import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const asset = name => readFileSync(new URL('../assets/' + name, import.meta.url), 'utf8');

export function buildDemo(fragment) {
  if (!fragment.trim() || !/\bCraftimeDemo\s*\(/.test(fragment)) throw Error('Provide a fragment calling CraftimeDemo().');
  return asset('demo-shell.html')
    .replace('/* CRAFTIME_MATERIAL */', () => asset('demo-material.css'))
    .replace('<!-- CRAFTIME_APP -->', () => fragment);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [source, dest, extra] = process.argv.slice(2);
  if (!source || !dest || extra) throw Error('Usage: node build-demo.mjs app.inc.html new-demo.html');
  writeFileSync(dest, buildDemo(readFileSync(source, 'utf8')), {flag:'wx'});
}
