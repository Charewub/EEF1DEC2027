import { signInAnonymously } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { Bytes, doc, getDocFromServer, serverTimestamp, setDoc } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import { connect } from "./firebase.js";

const $ = id => document.getElementById(id);
const status = $("status");
const image = $("image");
const send = $("send");
let selection;
let previewUrl;

async function compress(file) {
  const url = URL.createObjectURL(file);
  try {
    const source = new Image();
    source.src = url;
    await source.decode();
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d", { alpha: false });
    for (const [edge, quality] of [[1280, .8], [1024, .74], [800, .68], [640, .58]]) {
      const scale = Math.min(1, edge / Math.max(source.naturalWidth, source.naturalHeight));
      canvas.width = Math.max(1, Math.round(source.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(source.naturalHeight * scale));
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(source, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", quality));
      if (blob?.type === "image/jpeg" && blob.size <= 180000) return blob;
    }
    throw new Error("Image exceeds upload limit");
  } finally {
    URL.revokeObjectURL(url);
  }
}

function setBusy(busy) {
  for (const id of ["cameraButton", "fileButton", "send"]) $(id).disabled = busy;
}

for (const [button, input] of [["cameraButton", "camera"], ["fileButton", "file"]]) {
  $(button).onclick = () => $(input).click();
  $(input).onchange = async event => {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    setBusy(true);
    status.textContent = "กำลังเตรียมรูป…";
    try {
      const blob = await compress(file);
      const nextUrl = URL.createObjectURL(blob);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      previewUrl = nextUrl;
      selection = { blob };
      image.src = nextUrl;
      image.hidden = false;
      $("placeholder").hidden = true;
      $("cameraButton").textContent = "ถ่ายใหม่";
      send.hidden = false;
      status.textContent = "รูปพร้อมส่ง · รูปจะปรากฏบนคอลลาจของงาน";
    } catch {
      status.textContent = "เปิดรูปนี้ไม่ได้ ลองถ่ายใหม่หรือเลือกไฟล์ JPG หรือ PNG";
    } finally {
      setBusy(false);
    }
  };
}

let backend;
send.onclick = async () => {
  if (!selection) return;
  setBusy(true);
  status.textContent = "กำลังส่งรูป…";
  try {
    if (!navigator.onLine) throw new Error("offline");
    backend ??= connect("participant");
    const { auth, photos } = backend;
    await auth.authStateReady();
    const user = auth.currentUser ?? (await signInAnonymously(auth)).user;
    selection.ref ??= doc(photos);
    const photo = Bytes.fromUint8Array(new Uint8Array(await selection.blob.arrayBuffer()));
    try {
      await setDoc(selection.ref, { photo, owner: user.uid, createdAt: serverTimestamp() });
    } catch (error) {
      const alreadySaved = await getDocFromServer(selection.ref).catch(() => null);
      if (!alreadySaved?.exists() || alreadySaved.data().owner !== user.uid) throw error;
    }
    send.hidden = true;
    $("cameraButton").textContent = "ถ่ายอีกคู่";
    status.textContent = "ส่งรูปสำเร็จ ✓";
  } catch (error) {
    console.error(error);
    status.textContent = error.message.startsWith("กรุณาตั้งค่า") ? error.message
      : "ส่งรูปยังไม่สำเร็จ ตรวจการเชื่อมต่อแล้วกดส่งรูปอีกครั้ง";
  } finally {
    setBusy(false);
  }
};
