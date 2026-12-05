// Проверка конфигов перед сборкой: node scripts/check-config.mjs [файл.json ...]
// Без аргументов проверяет встроенный src/content/config.default.json.
// Ловит битый JSON и показывает, какие ключи неизвестны игре (опечатки).
import { readFileSync } from 'node:fs';

const files = process.argv.length > 2 ? process.argv.slice(2) : ['src/content/config.default.json'];
const def = JSON.parse(readFileSync('src/content/config.default.json', 'utf8'));
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
let bad = 0;

function unknown(a, ref, path) {
  for (const k of Object.keys(a)) {
    const p = path ? path + '.' + k : k;
    if (!(k in ref)) { console.log('  неизвестный ключ:', p); bad++; }
    else if (isObj(a[k]) && isObj(ref[k])) unknown(a[k], ref[k], p);
  }
}

for (const f of files) {
  let j;
  try { j = JSON.parse(readFileSync(f, 'utf8')); } catch (e) { console.error(f + ': битый JSON: ' + e.message); process.exit(1); }
  console.log(f + ': JSON верный');
  if (isObj(j)) unknown(j, def, '');
}
if (bad) console.log('Найдено неизвестных ключей: ' + bad + ' (игра их проигнорирует)');
