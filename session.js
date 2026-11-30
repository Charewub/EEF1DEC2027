import {getAuth, onAuthStateChanged, signInAnonymously, signInWithEmailAndPassword, signOut}
  from 'https://www.gstatic.com/firebasejs/12.7.0/firebase-auth.js';
import {doc, getDocFromServer} from 'https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js';
import {connect} from './firebase.js';

export const byId = id => document.getElementById(id);
export const eventId = 'eef-thanks-live';
export const errorText = error => ({
  'auth/operation-not-allowed': 'กรุณาเปิดวิธีเข้าสู่ระบบที่ใช้ใน Firebase Authentication',
  'auth/invalid-credential': 'อีเมลหรือรหัสผ่านไม่ถูกต้อง',
  'permission-denied': 'บัญชีนี้ไม่มีสิทธิ์ หรือรอบกิจกรรมปิดแล้ว',
  unavailable: 'เชื่อมต่อ Firebase ไม่สำเร็จ กรุณาลองใหม่'
}[error.code] ?? error.message);

export function start({admin = false, onUser, onReset}) {
  const status = byId('status');
  const showError = error => { status.textContent = errorText(error); };
  try {
    const {app, db} = connect(admin ? 'thanks-admin' : 'thanks-player');
    const auth = getAuth(app);
    const login = byId('login');
    const logout = byId('logout');
    const retry = byId('retry-session');

    async function connectPlayer() {
      retry.hidden = true;
      status.textContent = 'กำลังเชื่อมต่อ…';
      try { await signInAnonymously(auth); }
      catch (error) { showError(error); retry.hidden = false; }
    }
    if (admin) {
      login.onsubmit = async event => {
        event.preventDefault();
        const submit = login.querySelector('button');
        const values = new FormData(login);
        submit.disabled = true;
        try {
          await signInWithEmailAndPassword(auth, values.get('email').trim(), values.get('password'));
          login.reset();
        } catch (error) { showError(error); }
        finally { submit.disabled = false; }
      };
      logout.onclick = () => signOut(auth).catch(showError);
    } else {
      retry.onclick = connectPlayer;
    }

    let generation = 0;
    onAuthStateChanged(auth, async user => {
      const current = ++generation;
      const active = () => generation === current;
      onReset();
      status.textContent = '';
      if (admin) {
        logout.hidden = !user;
        login.hidden = !!user;
      }
      if (!user) {
        if (!admin) await connectPlayer();
        return;
      }
      try {
        if (admin) {
          const grant = await getDocFromServer(doc(db, 'thanksAdmins', user.uid));
          if (!active()) return;
          if (!grant.exists()) throw Error('บัญชีนี้ยังไม่ได้รับสิทธิ์แอดมิน');
        }
        onUser(db, user, active);
      } catch (error) {
        if (active()) showError(error);
      }
    });
  } catch (error) {
    showError(error);
  }
}
