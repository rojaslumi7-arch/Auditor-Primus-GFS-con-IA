// ─────────────────────────────────────────────────────────────────────────────
// firebase.js — Configuración de Firebase para IAuditor
// ─────────────────────────────────────────────────────────────────────────────
// INSTRUCCIONES:
//   1. Ve a: https://console.firebase.google.com → tu proyecto → ⚙️ Configuración
//   2. Baja hasta "Tus apps" → haz clic en </> (Web) → registra la app
//   3. Copia los valores de firebaseConfig y pégalos AQUÍ abajo
//   4. Guarda el archivo
// ─────────────────────────────────────────────────────────────────────────────

import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getFunctions } from 'firebase/functions';

// ⬇️  REEMPLAZA ESTOS VALORES CON LOS DE TU PROYECTO FIREBASE
const firebaseConfig = {
  apiKey:            "AIzaSyD2ekNrQxit9RjFn0bKCjCF61UHeRs918c",
  authDomain:        "iauditor-primus.firebaseapp.com",
  projectId:         "iauditor-primus",
  storageBucket:     "iauditor-primus.firebasestorage.app",
  messagingSenderId: "941332271314",
  appId:             "1:941332271314:web:80da3955c7a02ed5059d0b",
  measurementId:     "G-KEKWE7B6JV"
};
// ⬆️  HASTA AQUÍ

// Inicializar Firebase
const app = initializeApp(firebaseConfig);

// Auth con Google
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const db = getFirestore(app);
export const functions = getFunctions(app);

export default app;
