import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('./style.css', import.meta.url), 'utf8');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const main = readFileSync(new URL('./main.js', import.meta.url), 'utf8');

test('todo list panel exists on the play HUD', () => {
  assert.match(html, /id="alerts"/);
  assert.match(main, /function renderAlerts\(/);
  assert.match(main, /id="alToggle"/);
});

test('phone todo HUD uses a 44px icon, count badge, and close toggle', () => {
  assert.match(main, /const mobileAlertsHud = \(\) => innerWidth <= 640 \|\| innerHeight <= 500/);
  assert.match(main, /class="al-icon" id="alToggle"/);
  assert.match(main, /class="al-badge"/);
  assert.match(main, /id="alClose"/);
  assert.match(main, /class="al-sheet-body"/);
  assert.match(css, /\.al-sheet\s*\{[^}]*overflow:\s*hidden/);
  assert.match(css, /\.al-sheet-body\s*\{[^}]*overflow:\s*auto/);
  assert.match(main, /aria-label="할 일 닫기"/);
  assert.match(main, /setAlertsCollapsed\(!alertsCollapsed\)/);
  assert.match(main, /setAlertsCollapsed\(true\)/);
  assert.match(css, /\.al-icon\s*\{[^}]*min-width:\s*44px/);
  assert.match(css, /\.al-icon\s*\{[^}]*min-height:\s*44px/);
  assert.match(css, /\.al-close\s*\{[^}]*min-width:\s*44px/);
  assert.match(css, /\.al-close\s*\{[^}]*min-height:\s*44px/);
});

test('todo list is placed below the right HUD so reality mode cannot hide it', () => {
  assert.match(main, /function placeAlerts\(/);
  assert.match(main, /el\.style\.top = `\$\{Math\.round\(r\.bottom \+ gap\)\}px`/);
  assert.match(main, /innerWidth - r\.left \+ gap/);
  assert.match(css, /#alerts\s*\{[^}]*z-index:\s*32/);
  assert.match(css, /body:has\(#alerts\.phone\) #guide:not\(\.mini\):not\(\[hidden\]\)/);
  assert.match(css, /#alerts\.phone\s*\{[^}]*safe-area-inset-right/);
  assert.match(css, /#alerts\.phone\.land \.al-sheet/);
});

test('phone todo list stays reachable after walking to a task and on rotate', () => {
  assert.match(main, /if \(mobileAlertsHud\(\) && !alertsCollapsed\) setAlertsCollapsed\(true\)/);
  assert.match(main, /lastAlertKey = '';\s*renderAlerts\(\);/);
});
