import {doc, onSnapshot, runTransaction, serverTimestamp} from 'https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js';
import {byId, errorText, eventId, start} from './session.js';

const form = byId('entry');
const status = byId('status');
const dialog = byId('letter-dialog');
const waiting = byId('waiting');
const read = byId('read-letter');
let subscriptions = [];
let letter;
let shown = false;
let arrivalTimer;

function revealArrival(active) {
  if (waiting.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden) {
    waiting.classList.add('has-arrived');
    read.hidden = false;
    displayLetter();
    return;
  }
  waiting.classList.add('is-arriving');
  arrivalTimer = setTimeout(() => {
    if (!active()) return;
    waiting.classList.remove('is-arriving');
    waiting.classList.add('has-arrived');
    read.hidden = false;
    displayLetter();
  }, 900);
}

function displayLetter() {
  if (!letter || dialog.open) return;
  byId('letter-message').textContent = letter.message;
  byId('letter-author').textContent = 'จาก ' + letter.name + ' · ' + letter.office;
  dialog.showModal();
  dialog.querySelector('.letter-sheet').scrollTop = 0;
}
read.onclick = displayLetter;

start({
  onReset() {
    subscriptions.forEach(stop => stop());
    subscriptions = [];
    dialog.close();
    byId('letter-message').textContent = '';
    byId('letter-author').textContent = '';
    form.reset();
    form.hidden = true;
    waiting.hidden = true;
    read.hidden = true;
    clearTimeout(arrivalTimer);
    waiting.classList.remove('is-arriving', 'has-arrived');
    letter = undefined;
    shown = false;
  },
  onUser(db, user, active) {
    const event = doc(db, 'thanksEvents', eventId);
    const own = doc(event, 'entries', user.uid);
    const submit = byId('submit');
    submit.disabled = false;
    let phase;
    let entered;
    const failed = error => { if (active()) status.textContent = errorText(error); };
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
      onSnapshot(own, snap => { entered = snap.exists(); render(); }, failed),
      onSnapshot(doc(event, 'inbox', user.uid), snap => {
        if (!active() || !snap.exists()) return;
        letter = snap.data();
        if (!shown) {
          shown = true;
          revealArrival(active);
        }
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
      submit.disabled = true;
      try {
        await runTransaction(db, async tx => {
          const [round, entry] = await Promise.all([tx.get(event), tx.get(own)]);
          if (entry.exists()) return;
          if (round.data()?.phase !== 'open') throw Error('ปิดรับข้อความรอบนี้แล้ว');
          tx.set(own, {email, nickname, office, message, createdAt: serverTimestamp()});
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
