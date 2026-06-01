import { initializeApp } from "firebase/app";
import { getFirestore, doc, getDoc, setDoc } from "firebase/firestore";

// Acá llamamos a las variables seguras que creamos en el archivo .env
const firebaseConfig = {
  apiKey: process.env.REACT_APP_FIREBASE_API_KEY,
  authDomain: process.env.REACT_APP_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.REACT_APP_FIREBASE_PROJECT_ID,
  storageBucket: process.env.REACT_APP_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.REACT_APP_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.REACT_APP_FIREBASE_APP_ID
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