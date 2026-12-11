import { initializeApp } from "https://www.gstatic.com/firebasejs/12.8.0/firebase-app.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/12.8.0/firebase-auth.js";
import { doc, getFirestore, setDoc } from "https://www.gstatic.com/firebasejs/12.8.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig, "starfall-game");
const auth = getAuth(app);
const db = getFirestore(app);

let signInPromise;

export async function submitOnlineScore(playerId, score) {
  await auth.authStateReady();

  if (!auth.currentUser) {
    signInPromise ??= signInAnonymously(auth).finally(() => {
      signInPromise = undefined;
    });
    await signInPromise;
  }

  const scoreId = `${auth.currentUser.uid}_${playerId}`;
  await setDoc(doc(db, "starfallScores", scoreId), { playerId, score });
}
