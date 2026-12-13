import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyAEQwDdVSaEBMTxtpDI87PWmQMGq8R_XNs',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'captain-nexus-199cc.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'captain-nexus-199cc',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'captain-nexus-199cc.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '770635003132',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:770635003132:web:771255059f95f663819379'
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

