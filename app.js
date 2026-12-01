const form = document.querySelector('#entry');
const status = document.querySelector('#status');
const button = form.querySelector('button');
const fields = ['deep', 'think', 'adapt', 'connect'];
const demo = new URLSearchParams(location.search).has('demo');
if (demo) status.textContent = 'โหมดทดลอง • ข้อมูลจะอยู่ในหน้านี้เท่านั้น';

let submissionId;
form.addEventListener('input', event => event.target.setCustomValidity(''));
form.addEventListener('submit', async event => {
  event.preventDefault();
  if (button.disabled) return;
  const response = {};
  for (const name of ['author', ...fields]) {
    const field = form.elements.namedItem(name);
    response[name] = field.value.trim();
    if (!response[name]) {
      field.setCustomValidity('กรุณากรอกข้อความ');
      field.reportValidity();
      return;
    }
  }
  button.disabled = true;
  try {
    if (!demo) {
      if (!window.firebaseConfig?.projectId) {
        status.textContent = 'กรุณาแจ้งผู้จัดกิจกรรมให้ตั้งค่า Firebase ก่อนรับคำตอบ';
        return;
      }
      status.textContent = 'กำลังบันทึกคำตอบ…';
      const base = 'https://www.gstatic.com/firebasejs/10.14.1/';
      const [app, auth, db] = await Promise.all(['firebase-app.js','firebase-auth.js','firebase-firestore.js'].map(file => import(base + file)));
      const instance = app.getApps()[0] || app.initializeApp(window.firebaseConfig);
      const session = auth.getAuth(instance);
      await session.authStateReady();
      const user = session.currentUser || (await auth.signInAnonymously(session)).user;
      const database = db.getFirestore(instance);
      submissionId ??= db.doc(db.collection(database,'milestones')).id;
      const ref = db.doc(database,'milestoneParticipants',user.uid,'milestones',submissionId);
      await db.runTransaction(database, async transaction => {
        const saved = await transaction.get(ref);
        if (saved.exists()) {
          Object.assign(response,saved.data());
          return;
        }
        transaction.set(ref,{...response,uid:user.uid,createdAt:db.serverTimestamp()});
      });
    }
    document.querySelector('#person').textContent = response.author;
    document.querySelector('#message').textContent = fields.map(key => response[key].replace(/\s+/gu,' ')).join(' ');
    document.querySelector('#writer').hidden = true;
    document.querySelector('#card').hidden = false;
    document.querySelector('#person').focus();
    window.scrollTo(0,0);
  } catch (error) {
    console.error(error.code || error.name);
    status.textContent = 'ยังบันทึกไม่สำเร็จ กรุณาตรวจสอบการเชื่อมต่อแล้วกดส่งอีกครั้ง';
  } finally {
    button.disabled = false;
  }
});
