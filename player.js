import {doc, onSnapshot, runTransaction, serverTimestamp} from 'https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js';
import {byId, errorText} from './session.js';
import {checkActiveRound, startWithRounds} from './rounds.js';
import {makeRecoveryKey, recoveryLink} from './recovery-key.js';

const form = byId('entry');
const status = byId('status');
const dialog = byId('letter-dialog');
const waiting = byId('waiting');
const read = byId('read-letter');
let subscriptions = [];
let letter;
const boat = byId('boat');
const waitingTitle = byId('waiting-title');
const waitingHint = byId('waiting-hint');

function setArrival(arrived) {
  waiting.classList.toggle('has-arrived', arrived);
  waitingTitle.textContent = arrived ? 'จดหมายมาถึงแล้ว' : 'ระหว่างทาง…';
  waitingHint.textContent = arrived ? 'แตะที่เรือเพื่อเปิดจดหมาย'
    : 'อีกสักครู่เราจะไปต่อพร้อมกัน เปิดหน้านี้ไว้ได้เลย';
  boat.disabled = !arrived;
  read.hidden = !arrived;
  read.textContent = 'เปิดจดหมาย';
}

function displayLetter() {
  if (!letter || dialog.open) return;
  byId('letter-message').textContent = letter.message;
  byId('letter-author').textContent = 'จาก ' + letter.name + ' · ' + letter.office;
  dialog.showModal();
  read.textContent = 'เปิดจดหมายอีกครั้ง';
  dialog.querySelector('.letter-sheet').scrollTop = 0;
}
read.onclick = displayLetter;
boat.onclick = displayLetter;

startWithRounds({
  onReset() {
    subscriptions.forEach(stop => stop());
    subscriptions = [];
    dialog.close();
    byId('letter-message').textContent = '';
    byId('letter-author').textContent = '';
    form.reset();
    form.hidden = true;
    waiting.hidden = true;
    letter = undefined;
    setArrival(false);
    byId('recovery-help').open = false;
    byId('recovery-help').hidden = true;
    byId('recovery-code').textContent = '';
    byId('recovery-link').removeAttribute('href');
  },
  onUser(db, user, active, eventId) {
    const event = doc(db, 'thanksEvents', eventId);
    const own = doc(event, 'entries', user.uid);
    const submit = byId('submit');
    submit.disabled = false;
    let phase;
    let entered;
    const failed = error => { if (active()) status.textContent = errorText(error); };
    function showRecovery(record) {
      if (!record?.token || !record?.code) return;
      byId('recovery-code').textContent = record.code;
      byId('recovery-link').href = recoveryLink(eventId, record.token);
      byId('recovery-help').hidden = false;
    }
    function render() {
      if (!active() || phase === undefined || entered === undefined) return;
      form.hidden = phase !== 'open' || entered;
      waiting.hidden = !entered;
      status.textContent = phase === 'missing' ? 'ยังไม่ได้ตั้งค่ารอบกิจกรรม'
        : !entered && phase !== 'open' ? 'ปิดรับข้อความรอบนี้แล้ว' : '';
    }
    subscriptions = [
      onSnapshot(event, snap => {
        phase = snap.exists() ? snap.data().phase : 'missing';
        render();
      }, failed),
      onSnapshot(own, snap => {
        if (!active()) return;
        entered = snap.exists();
        showRecovery(snap.data());
        render();
      }, failed),
      onSnapshot(doc(event, 'inbox', user.uid), snap => {
        if (!active() || !snap.exists()) return;
        const firstArrival = !letter;
        letter = snap.data();
        showRecovery(letter);
        if (firstArrival) setArrival(true);
      }, failed)
    ];
    form.onsubmit = async e => {
      e.preventDefault();
      const values = new FormData(form);
      const email = values.get('email').trim().toLowerCase();
      const nickname = values.get('nickname').trim();
      const office = values.get('office').trim();
      const message = values.get('message').trim();
      const emailPattern = /^[a-z0-9.!#$%&'*+=?^_`{|}~-]+@[a-z0-9-]+([.][a-z0-9-]+)+$/;
      if (!emailPattern.test(email)) {
        status.textContent = 'กรุณากรอกอีเมลให้ถูกต้อง';
        return;
      }
      if (!nickname || !office || !message) {
        status.textContent = 'กรุณากรอกชื่อเล่น สำนัก และข้อความ';
        return;
      }
      const recovery = makeRecoveryKey();
      submit.disabled = true;
      try {
        await runTransaction(db, async tx => {
          await checkActiveRound(tx, db, eventId);
          const [round, entry] = await Promise.all([tx.get(event), tx.get(own)]);
          if (entry.exists()) return;
          if (round.data()?.phase !== 'open') throw Error('ปิดรับข้อความรอบนี้แล้ว');
          tx.set(own, {email, nickname, office, message, ...recovery, createdAt: serverTimestamp()});
          tx.set(doc(event, 'emailClaims', email), {uid: user.uid});
        });
        if (active()) { entered = true; render(); }
      } catch (error) {
        if (active() && error.code === 'permission-denied' && phase === 'open') {
          status.textContent = 'บันทึกไม่ได้ อีเมลนี้อาจถูกใช้แล้ว กรุณาตรวจอีเมลและลองอีกครั้ง';
        } else { failed(error); }
      }
      finally { if (active()) submit.disabled = false; }
    };
  }
});
