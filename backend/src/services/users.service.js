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
    return listResult.users.map((u) => ({
        uid: u.uid,
        email: u.email || "",
        displayName: u.displayName || "",
        role: u.customClaims?.role || "user",
        disabled: Boolean(u.disabled),
        createdAt: u.metadata?.creationTime || null,
    }));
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
