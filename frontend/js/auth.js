import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
    getAuth,
    onAuthStateChanged,
    reload,
    signInWithEmailAndPassword,
    signOut,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { FIREBASE_WEB_CONFIG } from "./config.js";

const app = initializeApp(FIREBASE_WEB_CONFIG);
const auth = getAuth(app);

export async function loginWithEmail(email, password) {
    const credential = await signInWithEmailAndPassword(auth, email, password);
    return credential.user;
}

export async function signOutUser() {
    await signOut(auth);
}

export async function logout() {
    await signOutUser();
}

export async function getIdToken(forceRefresh = false) {
    const user = auth.currentUser;
    if (!user) return null;
    return user.getIdToken(forceRefresh);
}

export async function getUserRole(user) {
    if (user && typeof user === "object" && typeof user.role === "string") {
        return user.role;
    }

    const target =
        user && typeof user.getIdTokenResult === "function"
            ? user
            : auth.currentUser;

    if (!target || typeof target.getIdTokenResult !== "function") {
        return "user";
    }

    const tokenResult = await target.getIdTokenResult();
    return tokenResult.claims?.role || "user";
}

export async function getSessionUser() {
    const user = auth.currentUser;
    if (!user) return null;

    const tokenResult = await user.getIdTokenResult();
    return {
        uid: user.uid,
        email: user.email || null,
        displayName: user.displayName || null,
        role: tokenResult.claims?.role || "user",
    };
}

export async function onAuthChange(callback) {
    return onAuthStateChanged(auth, async (user) => {
        if (!user) {
            callback(null);
            return;
        }

        try {
            await reload(user);
        } catch {
            // mantém os dados em cache se o reload falhar
        }

        const activeUser = auth.currentUser || user;
        const tokenResult = await activeUser.getIdTokenResult();
        callback({
            uid: activeUser.uid,
            email: activeUser.email || null,
            displayName: activeUser.displayName || null,
            role: tokenResult.claims?.role || "user",
        });
    });
}
