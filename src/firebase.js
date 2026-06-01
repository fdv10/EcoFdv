import { initializeApp } from "firebase/app";
import { getFirestore, doc, getDoc, setDoc } from "firebase/firestore";

// Acá llamamos a las variables seguras que creamos en el archivo .env
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID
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
    console.error("Error cargando datos de Firebase:", e);
    return null;
  }
}

export async function saveData(data) {
  try {
    const ref = doc(db, "economia", STORAGE_KEY);
    await setDoc(ref, { value: JSON.stringify(data) });
  } catch (e) {
    console.error("Error guardando datos en Firebase:", e);
  }
}