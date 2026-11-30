import {doc, getDocFromServer} from 'https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js';
import {connect} from './firebase.js';

const form = document.getElementById('recover');
const status = document.getElementById('status');
const params = new URLSearchParams(location.hash.slice(1));
const round = params.get('round') ?? '';
const key = params.get('key') ?? '';
if (!/^[a-zA-Z0-9_-]{1,100}$/.test(round) || !/^[a-f0-9]{32}$/.test(key)) {
  form.hidden = true;
  status.textContent = 'กรุณาเปิดลิงก์ส่วนตัวที่ได้รับ';
} else {
  form.onsubmit = async event => {
    event.preventDefault();
    const code = document.getElementById('code').value.trim();
    if (!/^[0-9]{6}$/.test(code)) return;
    const submit = form.querySelector('button');
    submit.disabled = true;
    status.textContent = 'กำลังเปิดจดหมาย…';
    try {
      const {db} = connect('thanks-recovery');
      const snap = await getDocFromServer(doc(db, 'thanksEvents', round, 'recoveryLetters', key + '-' + code));
      if (!snap.exists()) {
        status.textContent = 'ยังไม่พบจดหมาย ลองตรวจรหัสหรือรอผู้จัดปล่อยจดหมาย';
        return;
      }
      const letter = snap.data();
      document.getElementById('message').textContent = letter.message;
      document.getElementById('author').textContent = 'จาก ' + letter.name + ' · ' + letter.office;
      document.getElementById('recovered').hidden = false;
      form.hidden = true;
      status.textContent = '';
    } catch (error) {
      console.error(error);
      status.textContent = 'เปิดจดหมายไม่ได้ กรุณาตรวจการเชื่อมต่อแล้วลองใหม่';
    } finally { submit.disabled = false; }
  };
}
