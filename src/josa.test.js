import test from 'node:test';
import assert from 'node:assert/strict';
import { hasBatchim, josa, withJosa } from './josa.js';

test('josa picks 이/가, 을/를, 은/는 from the final consonant', () => {
  assert.equal(hasBatchim('하나'), false);
  assert.equal(hasBatchim('민수'), false);
  assert.equal(hasBatchim('하늘'), true);
  assert.equal(withJosa('하나', 'iga'), '하나가');
  assert.equal(withJosa('민수', 'iga'), '민수가');
  assert.equal(withJosa('하늘', 'iga'), '하늘이');
  assert.equal(withJosa('밀짚모자', 'eul'), '밀짚모자를');
  assert.equal(withJosa('전정가위', 'eul'), '전정가위를');
  assert.equal(withJosa('꽃 바구니', 'eul'), '꽃 바구니를');
  assert.equal(withJosa('초록 앞치마', 'eul'), '초록 앞치마를');
  assert.equal(withJosa('꽃길 저고리', 'eul'), '꽃길 저고리를');
  assert.equal(withJosa('축제 한복', 'eul'), '축제 한복을');
  assert.equal(josa('하나', 'eun'), '는');
  assert.equal(josa('수박', 'eun'), '은');
});

test('으로/로 treats ㄹ batchim like an open syllable', () => {
  assert.equal(withJosa('하나', 'ro'), '하나로');
  assert.equal(withJosa('하늘', 'ro'), '하늘로');
  assert.equal(withJosa('민준', 'ro'), '민준으로');
});
