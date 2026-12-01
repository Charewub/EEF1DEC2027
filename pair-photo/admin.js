import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { onSnapshot, orderBy, query } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import { connect } from "./firebase.js";

const $ = id => document.getElementById(id);
const login = $("login");
const status = $("status");
const collage = $("collage");
const count = $("count");
const fullscreen = $("fullscreen");
const tiles = new Map();
let unsubscribe;

function removeTile(id) {
  const tile = tiles.get(id);
  if (!tile) return;
  URL.revokeObjectURL(tile.image.src);
  tile.frame.remove();
  tiles.delete(id);
}

function render(snapshot) {
  for (const change of snapshot.docChanges()) {
    removeTile(change.doc.id);
    if (change.type === "removed") continue;
    const { photo } = change.doc.data();
    const frame = document.createElement("figure");
    const image = document.createElement("img");
    image.loading = "lazy";
    image.decoding = "async";
    image.alt = "ภาพถ่ายคู่จากงาน EEF MilestONE";
    image.src = URL.createObjectURL(new Blob([photo.toUint8Array()], { type: "image/jpeg" }));
    const badge = document.createElement("span");
    badge.className = "badge";
    badge.textContent = "ล่าสุด";
    frame.append(image, badge);
    tiles.set(change.doc.id, { frame, image });
  }
  snapshot.docs.forEach((item, index) => {
    const { frame } = tiles.get(item.id);
    const current = collage.children[index];
    if (current !== frame) collage.insertBefore(frame, current ?? null);
  });
  count.textContent = `${snapshot.size.toLocaleString("th-TH")} รูป`;
  count.hidden = false;
  fullscreen.hidden = !document.fullscreenEnabled;
  status.textContent = snapshot.empty ? "ยังไม่มีรูปที่ส่งเข้ามา" : "";
}

try {
  const { auth, photos } = connect("admin");
  login.onsubmit = async event => {
    event.preventDefault();
    const button = login.querySelector("button");
    button.disabled = true;
    status.textContent = "กำลังเข้าสู่ระบบ…";
    try {
      await signInWithEmailAndPassword(auth, $("email").value.trim(), $("password").value);
      $("password").value = "";
    } catch (error) {
      console.error(error);
      status.textContent = "เข้าสู่ระบบไม่ได้ โปรดตรวจอีเมล รหัสผ่าน และการตั้งค่า Firebase";
    } finally {
      button.disabled = false;
    }
  };
  $("logout").onclick = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error(error);
      status.textContent = "ออกจากระบบไม่สำเร็จ";
    }
  };

  onAuthStateChanged(auth, user => {
    unsubscribe?.();
    for (const id of tiles.keys()) removeTile(id);
    const signedIn = Boolean(user && !user.isAnonymous);
    login.hidden = signedIn;
    $("logout").hidden = !signedIn;
    count.hidden = true;
    fullscreen.hidden = true;
    status.textContent = signedIn ? "กำลังโหลดรูป…" : "";
    if (!signedIn) return;
    unsubscribe = onSnapshot(query(photos, orderBy("createdAt", "desc")), render, error => {
      console.error(error);
      status.textContent = error.code === "permission-denied"
        ? "บัญชีนี้ยังไม่มีสิทธิ์ดูคอลลาจ ตรวจว่ามีเอกสาร thanksAdmins ที่ใช้ UID ของบัญชีนี้เป็น Document ID"
        : "โหลดรูปไม่ได้ ลองเปิดหน้านี้ใหม่";
    });
  });
} catch (error) {
  login.hidden = true;
  status.textContent = error.message;
}

fullscreen.onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await $("dashboard").requestFullscreen();
  } catch (error) {
    console.error(error);
    status.textContent = "เบราว์เซอร์เปิดโหมดเต็มจอไม่ได้";
  }
};
document.addEventListener("fullscreenchange", () => {
  fullscreen.textContent = document.fullscreenElement ? "ออกจากเต็มจอ" : "แสดงเต็มจอ";
});
