# EEF MilestONE
เว็บกิจกรรมภาษาไทยสำหรับมือถือและคอมพิวเตอร์ ใช้ HTML, CSS และ JavaScript โดยไม่ต้อง build
สำหรับอัปเดตเว็บเดิม ให้อัปโหลดไฟล์ชุดนี้ทับที่ root และใช้ firebase-config.js เดิมใน GitHub สำหรับการติดตั้งใหม่ ให้สร้าง firebase-config.js โดยกำหนด window.firebaseConfig เป็น Web app configuration ของโปรเจกต์

## ทดลอง
เปิด terminal ในโฟลเดอร์ที่มี index.html แล้วรัน `python -m http.server 8000` เปิด http://localhost:8000/?demo เพื่อทดลองกรอกชื่อและส่งคำตอบดูการ์ดโดยไม่เขียนข้อมูล

## เชื่อม Firebase
1. เปิด Firebase Console เลือกโปรเจกต์กิจกรรม เพิ่ม Web app ใน Project settings แล้วคัดลอกออบเจ็กต์ firebaseConfig ไปใส่หลังเครื่องหมายเท่ากับใน firebase-config.js ใช้เฉพาะค่าเว็บแอป ไม่ใส่ service account หรือ private key
2. เปิด Authentication → Sign-in method → Anonymous และสร้าง Cloud Firestore database แบบ (default)
3. ใน Firestore → Rules สำหรับโปรเจกต์ใหม่ วางเนื้อหา firestore.rules แล้ว Publish หากใช้โปรเจกต์ร่วม ให้นำเฉพาะบล็อก match /milestoneParticipants เข้าไปใน match /databases/{database}/documents เดิม และตรวจว่าไม่มีกฎ wildcard เดิมเปิดอ่านหรือเขียนทุก collection
4. คำตอบแต่ละรายการเก็บใน milestoneParticipants/{uid}/milestones/{id} มีชื่อ ข้อความต้นฉบับ 4 ช่อง และเวลาเซิร์ฟเวอร์ ผู้จัดดูข้อมูลผ่าน Firebase Console ได้

## เปิด GitHub Pages
1. แตก ZIP แล้วอัปโหลดไฟล์ภายในโฟลเดอร์ MilestONE ลง branch main ให้ index.html อยู่ระดับรากของ repository และวางรูปกับไฟล์ฟอนต์ไว้ระดับเดียวกัน
2. ไปที่ Settings → Pages → Deploy from a branch → main → /(root) แล้ว Save
3. เพิ่มโดเมน Pages ของคุณ เช่น username.github.io ใน Firebase Authentication → Settings → Authorized domains
4. เปิด URL จาก Pages โดยไม่มี ?demo ส่งคำตอบทดสอบหนึ่งรายการ แล้วตรวจชื่อ ข้อความ 4 ช่องและเวลาใน Firestore ก่อนแจก URL ผู้เข้าร่วม

การ์ดปรากฏเมื่อ Firebase ยืนยันการบันทึก จัดข้อความตามลำดับ รู้ลึก คิดไว ปรับไว เชื่อมใจ รองรับ 1,500 ตัวอักษรต่อช่อง เมื่อโหลดหน้าใหม่จะกลับไปยังหน้ากรอก การส่งใหม่เป็นคำตอบใหม่
