import { getAuth } from "firebase-admin/auth";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "../config/firebase.js";

const adminAuth = getAuth();
const VALID_ROLES = ["user", "agent", "admin"];

function createHttpError(statusCode, code, message) {
    const err = new Error(message);
    err.statusCode = statusCode;
    err.code = code;
    return err;
}

export async function listUsers() {
    const listResult = await adminAuth.listUsers(1000);
    const snap = await db.collection("users").get();
    const firestoreByUid = new Map(
        snap.docs.map((doc) => [doc.id, doc.data() || {}]),
    );

    return listResult.users.map((u) => {
        const docData = firestoreByUid.get(u.uid) || {};
        return {
            uid: u.uid,
            email: u.email || docData.email || "",
            displayName: u.displayName || docData.displayName || "",
            role: u.customClaims?.role || docData.role || "user",
            disabled: Boolean(u.disabled),
            createdAt: u.metadata?.creationTime || null,
        };
    });
}

export async function createUser({
    email,
    password,
    displayName = "",
    role = "user",
}) {
    const cleanEmail = String(email || "")
        .trim()
        .toLowerCase();
    const cleanPassword = String(password || "");
    const cleanName = String(displayName || "").trim();
    const cleanRole = String(role || "user")
        .trim()
        .toLowerCase();

    if (!cleanEmail || !cleanEmail.includes("@")) {
        throw createHttpError(400, "BadRequest", "Informe um e-mail válido.");
    }

    if (cleanPassword.length < 6) {
        throw createHttpError(
            400,
            "BadRequest",
            "A senha deve ter pelo menos 6 caracteres.",
        );
    }

    if (!VALID_ROLES.includes(cleanRole)) {
        throw createHttpError(
            400,
            "BadRequest",
            `Perfil inválido. Use: ${VALID_ROLES.join(", ")}.`,
        );
    }

    try {
        const userRecord = await adminAuth.createUser({
            email: cleanEmail,
            password: cleanPassword,
            ...(cleanName ? { displayName: cleanName } : {}),
        });

        await adminAuth.setCustomUserClaims(userRecord.uid, {
            role: cleanRole,
        });

        await db.collection("users").doc(userRecord.uid).set({
            email: cleanEmail,
            displayName: cleanName,
            role: cleanRole,
            createdAt: FieldValue.serverTimestamp(),
        });

        return {
            uid: userRecord.uid,
            email: userRecord.email,
            displayName: userRecord.displayName || "",
            role: cleanRole,
        };
    } catch (err) {
        if (err?.code === "auth/email-already-exists") {
            throw createHttpError(
                409,
                "Conflict",
                "Já existe um usuário cadastrado com este e-mail.",
            );
        }
        throw err;
    }
}

export async function updateUser(uid, { displayName, password }) {
    const cleanUid = String(uid || "").trim();
    if (!cleanUid) {
        throw createHttpError(
            400,
            "BadRequest",
            "UID do usuário é obrigatório.",
        );
    }

    const authUpdates = {};
    const firestoreUpdates = { updatedAt: FieldValue.serverTimestamp() };

    if (displayName !== undefined) {
        const cleanName = String(displayName || "").trim();
        authUpdates.displayName = cleanName || null;
        firestoreUpdates.displayName = cleanName;
    }

    if (password !== undefined && String(password) !== "") {
        const cleanPassword = String(password);
        if (cleanPassword.length < 6) {
            throw createHttpError(
                400,
                "BadRequest",
                "A nova senha deve ter pelo menos 6 caracteres.",
            );
        }
        authUpdates.password = cleanPassword;
    }

    if (Object.keys(authUpdates).length === 0) {
        throw createHttpError(
            400,
            "BadRequest",
            "Informe um nome ou uma nova senha para atualizar.",
        );
    }

    try {
        const updatedRecord = await adminAuth.updateUser(cleanUid, authUpdates);

        await db
            .collection("users")
            .doc(cleanUid)
            .set(firestoreUpdates, { merge: true });

        return {
            uid: updatedRecord.uid,
            email: updatedRecord.email || "",
            displayName: updatedRecord.displayName || "",
            role: updatedRecord.customClaims?.role || "user",
            disabled: Boolean(updatedRecord.disabled),
        };
    } catch (err) {
        if (err?.code === "auth/user-not-found") {
            throw createHttpError(404, "NotFound", "Usuário não encontrado.");
        }
        throw err;
    }
}
