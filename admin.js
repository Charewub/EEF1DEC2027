import {collection, doc, getDocsFromServer, onSnapshot, runTransaction, serverTimestamp}
  from 'https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js';
import {byId, errorText} from './session.js';
import {checkActiveRound, createRound, startWithRounds} from './rounds.js';
import {makeRecoveryKey, recoveryLink} from './recovery-key.js';
import {makePairs} from './pairing.js';

const maxEntries = 225;
const responses = byId('responses');
const panel = byId('admin');
const status = byId('status');
const draw = byId('draw');
const release = byId('release');
const newRound = byId('new-round');
const table = byId('pairs');
let subscriptions = [];

async function confirmAction(title, text, confirmButtonText) {
  if (!globalThis.Swal) {
    throw Error('โหลดหน้าต่างยืนยันไม่สำเร็จ กรุณารีเฟรชหน้าเว็บ');
  }
  const result = await Swal.fire({
    title, text, confirmButtonText, icon: 'question',
    showCancelButton: true, cancelButtonText: 'ยกเลิก',
    confirmButtonColor: '#176044', cancelButtonColor: '#566459',
    focusCancel: true, customClass: {popup: 'gratitude-alert'}
  });
  return result.isConfirmed;
}

startWithRounds({
  admin: true,
  onReset() {
    subscriptions.forEach(stop => stop());
    subscriptions = [];
    panel.hidden = true;
    table.replaceChildren();
    responses.replaceChildren();
    byId('preview').hidden = true;
  },
  onUser(db, user, active, eventId) {
    const event = doc(db, 'thanksEvents', eventId);
    const entries = collection(event, 'entries');
    let phase;
    let total;
    let busy = false;
    let pairs = [];
    let submitted = [];
    let inbox = new Map();

    function renderResponses() {
      responses.replaceChildren();
      for (const row of submitted) {
        const tr = responses.insertRow();
        tr.insertCell().textContent = [row.nickname, row.office, row.email].join(' · ');
        tr.insertCell().textContent = row.message;
        const delivery = tr.insertCell();
        const letter = inbox.get(row.id);
        delivery.textContent = letter ? 'เข้ากล่องแล้ว' : 'ยังไม่เข้ากล่อง';
        const {code, token} = letter?.token ? letter : row;
        if (code && token) {
          const link = document.createElement('a');
          link.href = recoveryLink(eventId, token);
          link.textContent = 'ลิงก์ส่วนตัว · ' + code;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          delivery.append(document.createElement('br'), link);
        }
      }
    }
    panel.hidden = false;

    function refresh() {
      if (!active()) return;
      newRound.disabled = busy;
      const canDraw = ['open', 'locked'].includes(phase);
      draw.disabled = busy || !canDraw || !(total >= 2 && total <= maxEntries);
      draw.textContent = phase === 'locked' ? 'สุ่มจับคู่ใหม่' : 'ปิดรับและสุ่มจับคู่';
      release.disabled = busy || phase !== 'locked' || pairs.length < 2;
      byId('count').textContent = total === undefined ? 'กำลังโหลด…' : total + ' คน';
    }
    const failed = error => { if (active()) status.textContent = errorText(error); };

    subscriptions = [
      onSnapshot(event, snap => {
        if (!active()) return;
        phase = snap.data()?.phase;
        status.textContent = '';
        if (!snap.exists()) status.textContent = 'ยังไม่ได้สร้างรอบกิจกรรมใน Firebase';
        if (phase === 'released') status.textContent = 'ปล่อยจดหมายรอบนี้แล้ว';
        refresh();
      }, failed),
      onSnapshot(entries, snap => {
        if (!active()) return;
        total = snap.size;
        submitted = snap.docs.map(row => ({...row.data(), id: row.id}));
        renderResponses();
        if (total > maxEntries) status.textContent = 'รอบนี้รองรับสูงสุด 225 คำตอบ';
        refresh();
      }, failed),
      onSnapshot(collection(event, 'inbox'), snap => {
        if (!active()) return;
        inbox = new Map(snap.docs.map(row => [row.id, row.data()]));
        renderResponses();
      }, failed)
    ];
    refresh();

    newRound.onclick = async () => {
      if (newRound.disabled) return;
      busy = true;
      refresh();
      try {
        if (!await confirmAction(
          'เริ่มรอบใหม่?', 'ทุกหน้าจะเปลี่ยนไปยังรอบใหม่ ยอดเริ่มที่ 0 และคนเดิมส่งข้อความได้อีกครั้ง ข้อมูลรอบก่อนจะเก็บไว้', 'เริ่มรอบใหม่'
        ) || !active()) return;
        await createRound(db, eventId);
      } catch (error) { failed(error); }
      finally { busy = false; refresh(); }
    };

    draw.onclick = async () => {
      if (draw.disabled) return;
      busy = true;
      refresh();
      try {
        if (phase === 'open' && !await confirmAction(
          'ปิดรับและสุ่มจับคู่?', 'หลังยืนยัน ผู้ร่วมกิจกรรมจะส่งข้อความเพิ่มในรอบนี้ไม่ได้', 'ปิดรับและสุ่ม'
        )) return;
        if (!active()) return;
        await runTransaction(db, async tx => {
          await checkActiveRound(tx, db, eventId);
          const round = await tx.get(event);
          const current = round.data()?.phase;
          if (current === 'open') tx.update(event, {phase: 'locked'});
          else if (current !== 'locked') throw Error('รอบนี้ปล่อยจดหมายแล้ว');
        });
        const snapshot = await getDocsFromServer(entries);
        if (!active()) return;
        pairs = [];
        table.replaceChildren();
        byId('preview').hidden = true;
        if (snapshot.size < 2 || snapshot.size > maxEntries) throw Error('ต้องมีคำตอบระหว่าง 2 ถึง 225 คน');
        pairs = makePairs(snapshot.docs.map(row => ({id: row.id, ...row.data()})));
        for (const {sender, recipient} of pairs) {
          const tr = table.insertRow();
          for (const person of [sender, recipient]) {
            const cell = tr.insertCell();
            const name = document.createElement('strong');
            const detail = document.createElement('span');
            name.textContent = person.nickname;
            detail.textContent = [person.office, person.email].join(' · ');
            cell.append(name, detail);
          }
        }
        byId('preview').hidden = false;
        status.textContent = 'ตรวจผลการสุ่มก่อนปล่อยจดหมาย';
      } catch (error) { failed(error); }
      finally { busy = false; refresh(); }
    };
    release.onclick = async () => {
      if (release.disabled) return;
      busy = true;
      refresh();
      try {
        if (!await confirmAction(
          'ปล่อยจดหมายพร้อมกัน?', 'จดหมายจะขึ้นบนหน้าจอของผู้รับทั้ง ' + pairs.length + ' คน', 'ปล่อยจดหมาย'
        ) || !active()) return;
        const deliveries = pairs.map(({sender, recipient}) => ({
          recipient,
          letter: {
            senderUid: sender.id, name: sender.nickname, office: sender.office, message: sender.message,
            ...(recipient.token && recipient.code ? {token: recipient.token, code: recipient.code} : makeRecoveryKey())
          }
        }));
        await runTransaction(db, async tx => {
          await checkActiveRound(tx, db, eventId);
          const round = await tx.get(event);
          if (round.data()?.phase !== 'locked') throw Error('รอบนี้ถูกปล่อยแล้วหรือยังไม่ได้ปิดรับ');
          for (const {recipient, letter} of deliveries) {
            tx.set(doc(event, 'inbox', recipient.id), letter);
            const {name, office, message, token, code} = letter;
            tx.set(doc(event, 'recoveryLetters', token + '-' + code), {name, office, message});
          }
          tx.update(event, {phase: 'released', releasedAt: serverTimestamp(), count: pairs.length});
        });
        if (active()) status.textContent = 'ปล่อยจดหมายแล้ว ' + pairs.length + ' ฉบับ';
      } catch (error) { failed(error); }
      finally { busy = false; refresh(); }
    };
  }
});
