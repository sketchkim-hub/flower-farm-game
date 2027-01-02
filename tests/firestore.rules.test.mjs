import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc, deleteDoc, updateDoc, collection, getDocs, query, orderBy, limit, serverTimestamp, writeBatch } from 'firebase/firestore';

const PROJECT = 'demo-flowerfarm';
const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8');

const tinyImage = '/9j/' + 'A'.repeat(80);

function shareBody(uid, over = {}) {
  return {
    v: 1, uid,
    farmName: '햇살농장', ownerName: '하나', message: '봄꽃이 피었어요',
    level: 3, seasonName: '봄', seasonDay: 2, dateLabel: '봄 2일',
    moneyTier: '100만 원대', plantedCount: 8, facilityCount: 2, harvested: 10,
    look: null,
    image: tinyImage, imageMime: 'image/jpeg', imageBytes: 63, imageW: 800, imageH: 600,
    createdAt: serverTimestamp(),
    ...over,
  };
}

async function createShare(db, uid, id, over = {}) {
  const batch = writeBatch(db);
  batch.set(doc(db, 'shareLimits', uid), { lastShareAt: serverTimestamp(), lastShareId: id });
  batch.set(doc(db, 'farmShares', id), shareBody(uid, over));
  await batch.commit();
}

const env = await initializeTestEnvironment({
  projectId: PROJECT,
  firestore: { rules, host: '127.0.0.1', port: 8080 },
});

let failed = 0;
async function check(name, fn) {
  try { await fn(); console.log('ok', name); }
  catch (e) { failed++; console.error('FAIL', name, e); }
}

await env.clearFirestore();

await check('unauthenticated user can read a share', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'farmShares', 'shareRead1'), { ...shareBody('owner1'), createdAt: new Date() });
  });
  const guest = env.unauthenticatedContext().firestore();
  await assertSucceeds(getDoc(doc(guest, 'farmShares', 'shareRead1')));
});

await check('guest cannot create a share', async () => {
  const guest = env.unauthenticatedContext().firestore();
  await assertFails(setDoc(doc(guest, 'farmShares', 'shareGuest1'), shareBody('guest')));
});

await check('signed-in user can create a valid share with rate-limit doc', async () => {
  const alice = env.authenticatedContext('alice').firestore();
  await assertSucceeds(createShare(alice, 'alice', 'shareAlice1'));
});

await check('create rejects extra fields and oversized names', async () => {
  const bob = env.authenticatedContext('bob').firestore();
  await assertFails(createShare(bob, 'bob', 'shareBobBad', { farmName: '이름이너무너무너무너무너무긴농장이름입니다' }));
  await assertFails(createShare(bob, 'bob', 'shareBobBad2', { hacker: true }));
});

await check('other users cannot update or delete', async () => {
  const eve = env.authenticatedContext('eve').firestore();
  await assertFails(updateDoc(doc(eve, 'farmShares', 'shareAlice1'), { message: '바꿈' }));
  await assertFails(deleteDoc(doc(eve, 'farmShares', 'shareAlice1')));
});

await check('creator can delete own share', async () => {
  const alice = env.authenticatedContext('alice').firestore();
  await assertSucceeds(deleteDoc(doc(alice, 'farmShares', 'shareAlice1')));
});

await check('rate limit blocks a second share within 90 seconds', async () => {
  const cara = env.authenticatedContext('cara').firestore();
  await assertSucceeds(createShare(cara, 'cara', 'shareCara001'));
  await assertFails(createShare(cara, 'cara', 'shareCara002'));
});

await check('latest list is allowed with a small limit', async () => {
  const guest = env.unauthenticatedContext().firestore();
  await assertSucceeds(getDocs(query(collection(guest, 'farmShares'), orderBy('createdAt', 'desc'), limit(8))));
  await assertFails(getDocs(query(collection(guest, 'farmShares'), orderBy('createdAt', 'desc'), limit(50))));
});

async function createReferralProfile(db, uid, code) {
  const batch = writeBatch(db);
  batch.set(doc(db, 'referralProfiles', uid), {
    code, credited: [], claimed: [], createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'referralCodes', code), { uid, createdAt: serverTimestamp() });
  await batch.commit();
}

async function redeemFriend(db, friendUid, code, referrerUid, credited) {
  const batch = writeBatch(db);
  batch.set(doc(db, 'referralRedemptions', friendUid), {
    code, referrerUid, createdAt: serverTimestamp(),
  });
  batch.set(doc(db, 'referralProgress', friendUid), {
    uid: friendUid, referrerUid, level: 1, updatedAt: serverTimestamp(),
  });
  if (credited) batch.update(doc(db, 'referralProfiles', referrerUid), { credited });
  await batch.commit();
}

await check('owner can create a referral profile and public code lookup', async () => {
  const host = env.authenticatedContext('host1').firestore();
  await assertSucceeds(createReferralProfile(host, 'host1', 'KKATG2'));
  const guest = env.unauthenticatedContext().firestore();
  await assertSucceeds(getDoc(doc(guest, 'referralCodes', 'KKATG2')));
});

await check('friend can redeem once, cannot redeem own code, cannot redeem twice', async () => {
  const friend = env.authenticatedContext('friend1').firestore();
  await assertSucceeds(redeemFriend(friend, 'friend1', 'KKATG2', 'host1', ['friend1']));
  await assertFails(redeemFriend(friend, 'friend1', 'KKATG2', 'host1', ['friend1']));
  const host = env.authenticatedContext('host1').firestore();
  await assertFails(setDoc(doc(host, 'referralRedemptions', 'host1'), {
    code: 'KKATG2', referrerUid: 'host1', createdAt: serverTimestamp(),
  }));
});

await check('referrer credited list cannot grow past 10', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'referralProfiles', 'hostCap'), {
      code: 'CAPAAA', credited: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'], claimed: [], createdAt: new Date(),
    });
    await setDoc(doc(db, 'referralCodes', 'CAPAAA'), { uid: 'hostCap', createdAt: new Date() });
  });
  const extra = env.authenticatedContext('friendCap').firestore();
  await assertFails(redeemFriend(extra, 'friendCap', 'CAPAAA', 'hostCap', ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'friendCap']));
});

await check('referrer claim needs friend level 5 and can happen once', async () => {
  const host = env.authenticatedContext('host1').firestore();
  await assertFails(updateDoc(doc(host, 'referralProfiles', 'host1'), { claimed: ['friend1'] }));
  await env.withSecurityRulesDisabled(async (ctx) => {
    await updateDoc(doc(ctx.firestore(), 'referralProgress', 'friend1'), { level: 5, referrerUid: 'host1', uid: 'friend1', updatedAt: new Date() });
  });
  await assertSucceeds(updateDoc(doc(host, 'referralProfiles', 'host1'), { claimed: ['friend1'] }));
  await assertFails(updateDoc(doc(host, 'referralProfiles', 'host1'), { claimed: ['friend1'] }));
});

await check('friend can raise own progress level and stranger cannot claim', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'referralProgress', 'friend1'), {
      uid: 'friend1', referrerUid: 'host1', level: 5, updatedAt: new Date(Date.now() - 20000),
    });
  });
  const friend = env.authenticatedContext('friend1').firestore();
  await assertSucceeds(updateDoc(doc(friend, 'referralProgress', 'friend1'), {
    uid: 'friend1', referrerUid: 'host1', level: 6, updatedAt: serverTimestamp(),
  }));
  const eve = env.authenticatedContext('eve').firestore();
  await assertFails(updateDoc(doc(eve, 'referralProfiles', 'host1'), { claimed: ['friend1', 'eve'] }));
});

await check('share may carry a valid referral code', async () => {
  const host = env.authenticatedContext('hostShare').firestore();
  await assertSucceeds(createShare(host, 'hostShare', 'shareRef001', { refCode: 'KKATG2' }));
  await assertFails(createShare(env.authenticatedContext('hostBad').firestore(), 'hostBad', 'shareRefBad', { refCode: 'bad' }));
});

await check('report create once, no public read', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'farmShares', 'shareRep001'), { ...shareBody('owner2'), createdAt: new Date() });
  });
  const dan = env.authenticatedContext('dan').firestore();
  await assertSucceeds(setDoc(doc(dan, 'farmShareReports', 'shareRep001_dan'), {
    shareId: 'shareRep001', uid: 'dan', reason: '광고·도배', createdAt: serverTimestamp(),
  }));
  const guest = env.unauthenticatedContext().firestore();
  await assertFails(getDoc(doc(guest, 'farmShareReports', 'shareRep001_dan')));
});

await env.cleanup();
if (failed) {
  console.error(failed + ' rule tests failed');
  process.exit(1);
}
console.log('all rule tests passed');
