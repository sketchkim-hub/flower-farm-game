import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  HOLD_AD, HOLD_NATIVE, HOLD_HIDDEN, HOLD_BLUR,
  createPlaybackGate, shouldSilencePlayback, beginAdAudioSession, runWithAdAudio,
} from './adAudio.js';

function fakeAudio({ music = true, sfx = true } = {}) {
  const gate = createPlaybackGate();
  const log = [];
  const audio = {
    music,
    sfx,
    paused: false,
    log,
    holdPlayback(reason, opts) {
      if (!opts?.refresh) gate.hold(reason, { musicOn: audio.music });
      audio.paused = gate.silent;
      log.push(['hold', reason, audio.paused, audio.music]);
    },
    silencePlayback() {
      audio.paused = true;
      log.push(['silence']);
    },
    releasePlayback(reason) {
      gate.release(reason);
      audio.paused = gate.silent;
      log.push(['release', reason, audio.paused, audio.music, gate.shouldRestoreMusic(audio.music)]);
    },
    setMusic(on) { audio.music = !!on; },
    get gate() { return gate; },
    get restoredMusic() { return !audio.paused && gate.shouldRestoreMusic(audio.music); },
  };
  return audio;
}

test('fullscreen silence covers hidden, native pause, ads, and blur', () => {
  assert.equal(shouldSilencePlayback({}), false);
  assert.equal(shouldSilencePlayback({ hidden: true }), true);
  assert.equal(shouldSilencePlayback({ nativePaused: true }), true);
  assert.equal(shouldSilencePlayback({ adActive: true }), true);
  assert.equal(shouldSilencePlayback({ blurred: true }), true);
});

test('showing an ad pauses playback immediately', async () => {
  const audio = fakeAudio({ music: true });
  let pausedDuringAd = false;
  await runWithAdAudio(audio, async () => {
    pausedDuringAd = audio.paused;
  });
  assert.equal(pausedDuringAd, true);
  assert.equal(audio.paused, false);
});

test('BGM resumes after the ad only when the player had music on', async () => {
  const audio = fakeAudio({ music: true });
  await runWithAdAudio(audio, async () => {});
  assert.equal(audio.music, true);
  assert.equal(audio.paused, false);
  assert.equal(audio.restoredMusic, true);
});

test('manual music mute stays muted after the ad', async () => {
  const audio = fakeAudio({ music: false });
  await runWithAdAudio(audio, async () => {
    assert.equal(audio.paused, true);
    assert.equal(audio.music, false);
  });
  assert.equal(audio.music, false);
  assert.equal(audio.paused, false);
  assert.equal(audio.restoredMusic, false);
  assert.equal(audio.gate.shouldRestoreMusic(audio.music), false);
});

test('ad failure and thrown errors still restore audio', async () => {
  const failed = fakeAudio({ music: true });
  await assert.rejects(() => runWithAdAudio(failed, async () => { throw new Error('show failed'); }));
  assert.equal(failed.paused, false);
  assert.equal(failed.music, true);

  const loadFail = fakeAudio({ music: true });
  const result = await runWithAdAudio(loadFail, async () => 'unavailable');
  assert.equal(result, 'unavailable');
  assert.equal(loadFail.paused, false);
});

test('duplicate dismiss and nested ads do not unmute too early', async () => {
  const audio = fakeAudio({ music: true });
  const outer = beginAdAudioSession(audio);
  const inner = beginAdAudioSession(audio);
  assert.equal(audio.paused, true);
  assert.equal(audio.gate.count(HOLD_AD), 2);
  inner.release();
  inner.release();
  assert.equal(audio.paused, true);
  outer.ensurePaused();
  assert.equal(audio.gate.count(HOLD_AD), 1);
  outer.release();
  outer.release();
  assert.equal(audio.paused, false);
  assert.equal(audio.music, true);
});

test('native pause during an ad keeps silence until both reasons clear', () => {
  const gate = createPlaybackGate();
  gate.hold(HOLD_AD, { musicOn: true });
  gate.hold(HOLD_NATIVE, { musicOn: true });
  gate.hold(HOLD_HIDDEN, { musicOn: true });
  assert.equal(gate.silent, true);
  gate.release(HOLD_AD);
  gate.release(HOLD_AD);
  assert.equal(gate.silent, true);
  assert.equal(gate.shouldRestoreMusic(true), false);
  gate.release(HOLD_HIDDEN);
  gate.release(HOLD_BLUR);
  assert.equal(gate.silent, true);
  gate.release(HOLD_NATIVE);
  assert.equal(gate.silent, false);
  assert.equal(gate.shouldRestoreMusic(true), true);
  assert.equal(gate.shouldRestoreMusic(false), false);
});

test('turning music off during a hold is respected on restore', async () => {
  const audio = fakeAudio({ music: true });
  await runWithAdAudio(audio, async () => {
    audio.setMusic(false);
  });
  assert.equal(audio.music, false);
  assert.equal(audio.restoredMusic, false);
});

test('missing audio adapter is a no-op', async () => {
  const value = await runWithAdAudio(null, async (session) => {
    session.ensurePaused();
    session.release();
    return 7;
  });
  assert.equal(value, 7);
});

test('reward-style session: pause before show, keep pause on showed, restore on dismiss', async () => {
  const audio = fakeAudio({ music: true });
  const events = [];
  const result = await runWithAdAudio(audio, async (session) => {
    events.push(['before-show', audio.paused]);
    session.ensurePaused(); // Showed
    events.push(['showed', audio.paused]);
    session.ensurePaused(); // duplicate Showed
    session.release();      // Dismissed
    events.push(['dismissed', audio.paused, audio.music]);
    session.release();      // duplicate Dismissed
    return 'rewarded';
  });
  assert.equal(result, 'rewarded');
  assert.deepEqual(events, [
    ['before-show', true],
    ['showed', true],
    ['dismissed', false, true],
  ]);
  assert.equal(audio.paused, false);
});

test('ads.js pauses native rewarded audio before show and restores on every exit', () => {
  const src = readFileSync(new URL('./ads.js', import.meta.url), 'utf8');
  assert.match(src, /runWithAdAudio\(audio/);
  assert.match(src, /RewardAdPluginEvents\.Showed/);
  assert.match(src, /RewardAdPluginEvents\.Dismissed/);
  assert.match(src, /RewardAdPluginEvents\.FailedToShow/);
  assert.match(src, /session\.ensurePaused\(\)/);
  assert.match(src, /session\.release\(\)/);
  const showIdx = src.indexOf('A.showRewardVideoAd()');
  const wrapIdx = src.indexOf('return await runWithAdAudio(audio');
  assert.ok(wrapIdx >= 0 && showIdx > wrapIdx, 'native rewarded show happens inside the audio hold');
});

test('audio.js mutes master gain and listens for Capacitor pause while ads can cover the WebView', () => {
  const src = readFileSync(new URL('./audio.js', import.meta.url), 'utf8');
  assert.match(src, /master\.gain\.value = 0/);
  assert.match(src, /master\.gain\.setValueAtTime\(0/);
  assert.match(src, /document\.addEventListener\('pause'/);
  assert.match(src, /document\.addEventListener\('resume'/);
  assert.match(src, /visibilitychange/);
  assert.match(src, /addEventListener\('blur'/);
  assert.match(src, /__flowerFarmNativeAudio/);
  assert.match(src, /holdPlayback/);
  assert.match(src, /releasePlayback/);
});

test('MainActivity tells the WebView to silence audio across AdActivity pause and resume', () => {
  const src = readFileSync(new URL('../android/app/src/main/java/com/sketchkimhub/kkotgilfarm/MainActivity.java', import.meta.url), 'utf8');
  assert.match(src, /notifyGameAudio\("pause"\)/);
  assert.match(src, /notifyGameAudio\("resume"\)/);
  assert.match(src, /__flowerFarmNativeAudio/);
});
