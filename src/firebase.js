import { initializeApp } from "firebase/app";
import { getFirestore, doc, getDoc, setDoc } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyCYd1VnM6vmiq8UhJicuQzIBnSGET7hk2k",
  authDomain: "economiahogar.firebaseapp.com",
  projectId: "economiahogar",
  storageBucket: "economiahogar.firebasestorage.app",
  messagingSenderId: "337945797387",
  appId: "1:337945797387:web:e5b59df75c4c9c54b5b80e"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);

const STORAGE_KEY = "ef_v3";

export async function loadData() {
  try {
    const ref = doc(db, "economia", STORAGE_KEY);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data().value ? JSON.parse(snap.data().value) : null;
    }
    return null;
  } catch (e) {
    return null;
  }
}

export async function saveData(data) {
  try {
    const ref = doc(db, "economia", STORAGE_KEY);
    await setDoc(ref, { value: JSON.stringify(data) });
  } catch (e) {}
}
