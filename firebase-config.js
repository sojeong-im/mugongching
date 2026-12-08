import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js';
import {
  getFirestore,
  collection,
  addDoc,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-firestore.js';

const firebaseConfig = {
  apiKey: 'AIzaSyCMXsZ4-9VnQBVMYBf_1gJoQrN8oiD-Mws',
  authDomain: 'mugongching-form.firebaseapp.com',
  projectId: 'mugongching-form',
  storageBucket: 'mugongching-form.firebasestorage.app',
  messagingSenderId: '913982120097',
  appId: '1:913982120097:web:9f8a5b82ff63f206ae90e0'
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);

/**
 * 무공칭 2기 지원서를 Firestore `applications` 컬렉션에 저장합니다.
 * @param {Record<string, unknown>} applicationData
 * @returns {Promise<string>} 생성된 Firestore 문서 ID
 */
export async function saveApplicationToFirestore(applicationData) {
  const kstTime = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  }).format(new Date());

  const docRef = await addDoc(collection(db, 'applications'), {
    ...applicationData,
    submittedAtKst: kstTime,
    createdAt: serverTimestamp(),
    source: 'mugongching-2nd-web'
  });

  return docRef.id;
}
