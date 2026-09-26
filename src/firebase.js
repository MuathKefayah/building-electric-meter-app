// Fill these in from: Firebase console -> Project settings -> General -> "Your apps" -> SDK setup and configuration
// (console.firebase.google.com -> your project -> gear icon -> Project settings)
export const firebaseConfig = {
  apiKey: "AIzaSyBVfqiTRGuOkN_I6R3eW-vcT47BqrBLybI",
  authDomain: "building-electric-meter.firebaseapp.com",
  projectId: "building-electric-meter",
  storageBucket: "building-electric-meter.firebasestorage.app",
  messagingSenderId: "237973115111",
  appId: "1:237973115111:web:e8dc330267ca675d5c5242",
   measurementId: "G-D5GFZ4FVMH"
};

// The single Firestore document that stores all the building's data.
// Simple and sufficient for one building; if you manage several buildings later,
// give each one its own document id here.
export const BUILDING_DOC_PATH = ["buildings", "main"];

import { initializeApp } from "firebase/app";
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from "firebase/firestore";
import { getAuth } from "firebase/auth";

const app = initializeApp(firebaseConfig);
export let db;
try {
  db = initializeFirestore(app, {
    localCache: persistentLocalCache({
      tabManager: persistentMultipleTabManager(),
    }),
  });
} catch (error) {
  console.warn("Firestore browser cache unavailable; using memory cache.", error);
  db = getFirestore(app);
}
export const auth = getAuth(app);
