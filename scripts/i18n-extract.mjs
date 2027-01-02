// 번역할 문장 뽑기: node scripts/i18n-extract.mjs → src/i18n/keys.json, 빠진 번역 표시
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { transformI18n, htmlKeys } from './i18n-core.mjs';
const keys = new Set();
for (const f of ['main', 'data', 'economy', 'audio', 'ads', 'world', 'shopUI', 'gemShop', 'iapProducts', 'checkin', 'dailyOrders', 'localDate', 'workers', 'smartfarm', 'smartfarmWorld', 'smartfarmUI', 'character', 'characterUI']) transformI18n(readFileSync(`src/${f}.js`, 'utf8'), keys);
for (const k of htmlKeys(readFileSync('index.html', 'utf8'))) keys.add(k);
const list = [...keys];
writeFileSync('src/i18n/keys.json', JSON.stringify(list, null, 1));
console.log('keys', list.length);
for (const file of readdirSync('src/i18n').filter((f) => /^[a-z]{2}(-[A-Z]{2})?\.json$/.test(f) && f !== 'keys.json')) {
  const tr = JSON.parse(readFileSync(`src/i18n/${file}`, 'utf8'));
  const miss = list.filter((k) => !(k in tr));
  console.log(file, 'missing', miss.length);
  if (process.argv.includes('--missing')) writeFileSync(`src/i18n/missing-${file}`, JSON.stringify(Object.fromEntries(miss.map((k) => [k, ''])), null, 1));
}
