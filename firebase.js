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

// ⬇️  REEMPLAZA ESTOS VALORES CON LOS DE TU PROYECTO FIREBASE
const firebaseConfig = {
  apiKey:            "PEGA_AQUI_TU_apiKey",
  authDomain:        "PEGA_AQUI_TU_authDomain",
  projectId:         "PEGA_AQUI_TU_projectId",
  storageBucket:     "PEGA_AQUI_TU_storageBucket",
  messagingSenderId: "PEGA_AQUI_TU_messagingSenderId",
  appId:             "PEGA_AQUI_TU_appId"
};
// ⬆️  HASTA AQUÍ

// Inicializar Firebase
const app = initializeApp(firebaseConfig);

// Auth con Google
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export default app;
