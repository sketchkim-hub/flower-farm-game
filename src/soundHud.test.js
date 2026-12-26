import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('./style.css', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const main = readFileSync(new URL('./main.js', import.meta.url), 'utf8');

test('sound buttons sit below the status bar and keep a 44px phone tap target', () => {
  assert.match(html, /id="btnMusic"[^>]*class="pill snd-btn"/);
  assert.match(html, /id="btnSfx"[^>]*class="pill snd-btn"/);
  assert.match(css, /#topright\s*\{[^}]*safe-area-inset-top/);
  assert.match(css, /#topright\s*\{[^}]*safe-area-inset-right/);
  assert.match(css, /\.snd \.snd-btn\s*\{[^}]*min-width:\s*44px/);
  assert.match(css, /\.snd \.snd-btn\s*\{[^}]*min-height:\s*44px/);
  assert.match(css, /\.snd \.snd-btn\s*\{[^}]*touch-action:\s*manipulation/);
});

test('sound button taps stop before the farm canvas can take them', () => {
  assert.match(main, /btn\.addEventListener\('pointerdown', holdSoundTap\)/);
  assert.match(main, /btn\.addEventListener\('touchstart', holdSoundTap/);
  assert.match(main, /\$\('btnMusic'\)\.onclick = \(e\) => \{ e\.stopPropagation\(\)/);
  assert.match(main, /\$\('btnSfx'\)\.onclick = \(e\) => \{ e\.stopPropagation\(\)/);
});
