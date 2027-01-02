import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFarmShareSummary, moneyTier, readEquippedLook, lookSummary,
  filterShareText, sanitizeShareMessage, validateSharePayload,
  sharePageUrl, shareMessageKo, jpegBytesFromBase64, SHARE_LIMITS,
} from './farmShareCore.js';

const tinyJpegB64 = '/9j/' + 'A'.repeat(80);

function samplePayload(over = {}) {
  return {
    farmName: '햇살농장', ownerName: '하나', message: '봄꽃이 피었어요',
    level: 4, seasonName: '봄', seasonDay: 3, dateLabel: '봄 3일',
    moneyTier: '100만 원대', plantedCount: 12, facilityCount: 3, harvested: 40,
    look: null, image: tinyJpegB64, imageMime: 'image/jpeg',
    imageBytes: jpegBytesFromBase64(tinyJpegB64), imageW: 800, imageH: 600,
    ...over,
  };
}

test('money tiers follow gold bands', () => {
  assert.equal(moneyTier(-10), '빚이 있는 농장');
  assert.equal(moneyTier(50000), '10만 원 미만');
  assert.equal(moneyTier(250000), '10만 원대');
  assert.equal(moneyTier(3000000), '100만 원대');
  assert.equal(moneyTier(25000000), '1000만 원대');
  assert.equal(moneyTier(120000000), '1억 원 이상');
});

test('summary counts planted flowers and facilities', () => {
  const s = buildFarmShareSummary({
    farmName: '햇살농장', playerName: '하나', day: 9, level: 5, gold: 3200000,
    plots: [{ sp: 'tulip' }, { sp: 'rose', rough: true }, { sp: null }, { sp: 'lily' }],
    owned: { gh1: true, mill: false, coolerPlus: true },
    tiller: true, coolers: [{}], workers: { water: true, weed: false },
    stats: { harvested: 18 },
  });
  assert.equal(s.farmName, '햇살농장');
  assert.equal(s.ownerName, '하나');
  assert.equal(s.seasonName, '여름');
  assert.equal(s.seasonDay, 3);
  assert.equal(s.dateLabel, '여름 3일');
  assert.equal(s.plantedCount, 2);
  assert.equal(s.facilityCount, 5);
  assert.equal(s.harvested, 18);
  assert.equal(s.moneyTier, '100만 원대');
  assert.equal(s.look, null);
});

test('equipped look is read only when PR #32 character data exists', () => {
  assert.equal(readEquippedLook({ farmName: '꽃길농장' }), null);
  assert.equal(readEquippedLook({ character: {} }), null);
  const look = readEquippedLook({ character: { equipped: { hat: 'hat_wreath', hair: 'hair_braid', top: 'top_apron', boots: 'boot_brown', accessory: 'acc_shears', extra: 'nope' } } });
  assert.deepEqual(look, { hat: 'hat_wreath', hair: 'hair_braid', top: 'top_apron', boots: 'boot_brown', accessory: 'acc_shears' });
  assert.match(lookSummary(look), /꽃 화관/);
  const withLook = buildFarmShareSummary({ farmName: '꽃길농장', playerName: '하나', day: 0, level: 1, gold: 1, plots: [], character: { equipped: look } });
  assert.equal(withLook.look.hat, 'hat_wreath');
});

test('text filter strips urls, contacts, and light profanity', () => {
  assert.equal(filterShareText('  안녕  https://evil.example/x  하세요 ', 40), '안녕 하세요');
  assert.equal(filterShareText('www.spam.com 놀러와', 40).includes('spam'), false);
  assert.equal(filterShareText('연락 010-1234-5678 주세요', 40).includes('010'), false);
  assert.equal(filterShareText('메일 me@farm.com 으로', 40).includes('@'), false);
  assert.equal(filterShareText('메일 me@farm.com 으로', 40).includes('farm'), false);
  const bad = filterShareText('시발 멋진 농장', 40);
  assert.equal(bad.includes('시발'), false);
  assert.match(bad, /멋진 농장/);
  assert.equal(sanitizeShareMessage('가'.repeat(80)).length, SHARE_LIMITS.message);
});

test('payload validation accepts a clean share and rejects junk', () => {
  const ok = validateSharePayload(samplePayload());
  assert.equal(ok.ok, true);
  assert.equal(ok.value.farmName, '햇살농장');
  assert.equal(validateSharePayload(samplePayload({ imageMime: 'image/png' })).ok, false);
  assert.equal(validateSharePayload(samplePayload({ image: 'not-base64!!' })).ok, false);
  assert.equal(validateSharePayload(samplePayload({ level: 0 })).ok, false);
  assert.equal(validateSharePayload(samplePayload({ look: { hat: 'hat_straw', weapon: 'x' } })).ok, false);
  assert.equal(validateSharePayload(samplePayload({ refCode: 'KKATG2' })).ok, true);
  assert.equal(validateSharePayload(samplePayload({ refCode: 'KKATG2' })).value.refCode, 'KKATG2');
  assert.equal(validateSharePayload(samplePayload({ refCode: 'bad' })).ok, false);
  assert.equal(validateSharePayload(samplePayload({ imageW: 800, imageH: 1000 })).ok, false);
  const filtered = validateSharePayload(samplePayload({ message: '구경 https://x.com 하세요', farmName: '  햇살농장  ' }));
  assert.equal(filtered.ok, true);
  assert.equal(filtered.value.message.includes('http'), false);
});

test('share url and korean message', () => {
  assert.equal(sharePageUrl('abc123', 'https://flowerpathfarm.com/'), 'https://flowerpathfarm.com/farm.html?id=abc123');
  const msg = shareMessageKo({ farmName: '햇살농장', ownerName: '하나' }, 'https://flowerpathfarm.com/farm.html?id=abc123');
  assert.match(msg, /하나의 햇살농장/);
  assert.match(msg, /farm.html\?id=abc123/);
});
