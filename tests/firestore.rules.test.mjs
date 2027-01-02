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
