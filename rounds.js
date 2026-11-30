import {doc, onSnapshot, runTransaction, collection, serverTimestamp}
  from 'https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js';
import {byId, errorText, eventId, start} from './session.js';

function pointer(db) {
  return doc(db, 'thanksSettings', 'activeRound');
}

function currentRound(snapshot) {
  return snapshot.data()?.eventId ?? eventId;
}

export async function checkActiveRound(tx, db, roundId) {
  const active = await tx.get(pointer(db));
  if (currentRound(active) !== roundId) throw Error('เปลี่ยนรอบแล้ว กรุณารอให้หน้าจออัปเดต');
}

export async function createRound(db, previousId) {
  const next = doc(collection(db, 'thanksEvents'));
  await runTransaction(db, async tx => {
    await checkActiveRound(tx, db, previousId);
    tx.set(next, {phase: 'open'});
    tx.set(pointer(db), {eventId: next.id, updatedAt: serverTimestamp()});
  });
}

export function startWithRounds({admin = false, onReset, onUser}) {
  let unsubscribe = () => {};
  let generation = 0;
  start({
    admin,
    onReset() {
      generation++;
      unsubscribe();
      unsubscribe = () => {};
      onReset();
    },
    onUser(db, user, active) {
      let lastRound;
      unsubscribe = onSnapshot(pointer(db), {includeMetadataChanges: true}, snapshot => {
        if (!active() || snapshot.metadata.hasPendingWrites || snapshot.metadata.fromCache) return;
        const roundId = currentRound(snapshot);
        if (roundId === lastRound) return;
        lastRound = roundId;
        const round = ++generation;
        onReset();
        byId('status').textContent = 'กำลังโหลดรอบกิจกรรม…';
        onUser(db, user, () => active() && generation === round, roundId);
      }, error => {
        if (active()) byId('status').textContent = errorText(error);
      });
    }
  });
}
