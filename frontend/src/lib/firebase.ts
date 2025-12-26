import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import { getFirestore, Firestore } from 'firebase/firestore';
import { getAuth, Auth } from 'firebase/auth';

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "AIzaSyDQy_placeholder",
  authDomain: "sugushiru-48277.firebaseapp.com",
  projectId: "sugushiru-48277",
  storageBucket: "sugushiru-48277.firebasestorage.app",
  messagingSenderId: "102246866280129297200",
  appId: "1:102246866280129297200:web:placeholder"
};

let app: FirebaseApp;
let db: Firestore;
let auth: Auth;

if (typeof window !== 'undefined' && !getApps().length) {
  app = initializeApp(firebaseConfig);
  db = getFirestore(app);
  auth = getAuth(app);
} else if (typeof window !== 'undefined') {
  app = getApps()[0];
  db = getFirestore(app);
  auth = getAuth(app);
}

export { app, db, auth };

