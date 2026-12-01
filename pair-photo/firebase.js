import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { collection, getFirestore } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import { firebaseConfig } from "./config.js";

export function connect(role) {
  if (Object.values(firebaseConfig).some(value => !value)) {
    throw new Error("กรุณาตั้งค่า Firebase ใน config.js ก่อนใช้งาน");
  }
  const app = initializeApp(firebaseConfig, "eef-pair-photo-" + role);
  return {
    auth: getAuth(app),
    photos: collection(getFirestore(app), "eef_milestone_pair_photos"),
  };
}
