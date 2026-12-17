import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyCzIIH2TV46CIDkpKClP_kuEOGFbYxVeBE",
  authDomain: "brilliant-school-app.firebaseapp.com",
  projectId: "brilliant-school-app",
  storageBucket: "brilliant-school-app.firebasestorage.app",
  messagingSenderId: "948700129056",
  appId: "1:948700129056:web:758925002aa36eb5625945",
  measurementId: "G-PCRQF5P374",
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const db = getFirestore(app);