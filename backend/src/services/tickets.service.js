import { getAuth } from "firebase-admin/auth";
import { FieldValue } from "firebase-admin/firestore";
import { db } from "../config/firebase.js";

const COLLECTION = "tickets";
const adminAuth = getAuth();

function createHttpError(statusCode, code, message) {
    const err = new Error(message);
    err.statusCode = statusCode;
    err.code = code;
    return err;
}

async function resolveUserDisplayName(user) {
    if (user?.displayName && String(user.displayName).trim()) {
        return String(user.displayName).trim();
    }
    if (user?.name && String(user.name).trim()) {
        return String(user.name).trim();
    }
    if (user?.uid) {
        try {
            const authUser = await adminAuth.getUser(user.uid);
            if (authUser.displayName && authUser.displayName.trim()) {
                return authUser.displayName.trim();
            }
        } catch {
            // ignora erro de lookup e tenta Firestore
        }

        const userDoc = await db.collection("users").doc(user.uid).get();
        const docName = userDoc.data()?.displayName;
        if (docName && String(docName).trim()) {
            return String(docName).trim();
        }
    }
    return "";
}

async function buildUsersNameMap() {
    const byUid = new Map();
    const byEmail = new Map();

    const usersSnap = await db.collection("users").get();
    usersSnap.forEach((doc) => {
        const data = doc.data() || {};
        const name = String(data.displayName || "").trim();
        if (!name) return;

        byUid.set(doc.id, name);
        const email = String(data.email || "")
            .trim()
            .toLowerCase();
        if (email) byEmail.set(email, name);
    });

    try {
        const listResult = await adminAuth.listUsers(1000);
        listResult.users.forEach((u) => {
            const name = String(u.displayName || "").trim();
            if (!name) return;

            byUid.set(u.uid, name);
            const email = String(u.email || "")
                .trim()
                .toLowerCase();
            if (email) byEmail.set(email, name);
        });
    } catch {
        // fallback apenas com Firestore
    }

    return { byUid, byEmail };
}

export async function listTickets(user) {
    let query = db.collection(COLLECTION);

    if (user.role !== "admin") {
        query = query.where("requesterId", "==", user.uid);
    }

    const [snapshot, usersMaps] = await Promise.all([
        query.get(),
        buildUsersNameMap(),
    ]);

    const tickets = snapshot.docs.map((doc) => {
        const data = doc.data() || {};
        const uid = data.requesterId || data.createdByUid || data.userId || "";
        const emailKey = String(
            data.createdByEmail || data.requesterEmail || "",
        )
            .trim()
            .toLowerCase();

        const resolvedName =
            (uid && usersMaps.byUid.get(uid)) ||
            (emailKey && usersMaps.byEmail.get(emailKey)) ||
            data.requesterName ||
            data.createdByName ||
            "";

        const rawInteractions = Array.isArray(data.interactions)
            ? data.interactions
            : [];

        const interactions = rawInteractions.map((entry) => {
            const entryUid = String(entry?.authorUid || "").trim();
            const entryEmail = String(entry?.authorEmail || entry?.author || "")
                .trim()
                .toLowerCase();

            const authorName =
                String(entry?.authorName || "").trim() ||
                (entryUid && usersMaps.byUid.get(entryUid)) ||
                (entryEmail && usersMaps.byEmail.get(entryEmail)) ||
                "";

            return {
                ...entry,
                authorName,
            };
        });

        return {
            id: doc.id,
            ...data,
            requesterName: resolvedName,
            createdByName: resolvedName,
            interactions,
        };
    });

    return tickets.sort((a, b) => {
        const secA = a.createdAt?._seconds ?? a.createdAt?.seconds ?? 0;
        const secB = b.createdAt?._seconds ?? b.createdAt?.seconds ?? 0;
        return secB - secA;
    });
}

export async function createTicket(payload, user) {
    const title = String(payload?.title || "").trim();
    const description = String(payload?.description || "").trim();
    const priority = String(payload?.priority || "media")
        .trim()
        .toLowerCase();

    if (title.length < 3) {
        throw createHttpError(
            400,
            "BadRequest",
            "O título deve ter pelo menos 3 caracteres.",
        );
    }

    if (description.length < 5) {
        throw createHttpError(
            400,
            "BadRequest",
            "A descrição deve ter pelo menos 5 caracteres.",
        );
    }

    const displayName = await resolveUserDisplayName(user);

    const newTicket = {
        title,
        description,
        priority,
        status: "aberto",
        requesterId: user.uid,
        createdByUid: user.uid,
        requesterEmail: user.email || "",
        createdByEmail: user.email || "",
        requesterName: displayName,
        createdByName: displayName,
        interactions: [],
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
    };

    const docRef = await db.collection(COLLECTION).add(newTicket);
    const createdSnap = await docRef.get();

    return {
        id: docRef.id,
        ...createdSnap.data(),
    };
}

export async function updateTicket(ticketId, updates, user) {
    const docRef = db.collection(COLLECTION).doc(ticketId);
    const snap = await docRef.get();

    if (!snap.exists) {
        throw createHttpError(404, "NotFound", "Chamado não encontrado.");
    }

    const current = snap.data() || {};
    const isAdmin = user.role === "admin";
    const isOwner =
        current.requesterId === user.uid || current.createdByUid === user.uid;

    if (!isAdmin && !isOwner) {
        throw createHttpError(403, "Forbidden", "Sem permissão neste chamado.");
    }

    if (current.status === "resolvido" || current.status === "cancelado") {
        throw createHttpError(
            400,
            "BadRequest",
            "Chamados resolvidos ou cancelados não podem ser alterados.",
        );
    }

    const allowedUpdates = {
        updatedAt: FieldValue.serverTimestamp(),
    };

    if (updates.title !== undefined) {
        allowedUpdates.title = String(updates.title).trim();
    }
    if (updates.description !== undefined) {
        allowedUpdates.description = String(updates.description).trim();
    }
    if (updates.priority !== undefined) {
        allowedUpdates.priority = String(updates.priority).trim().toLowerCase();
    }
    if (updates.status !== undefined) {
        const nextStatus = String(updates.status).trim().toLowerCase();
        if (nextStatus === "resolvido" && !isAdmin) {
            throw createHttpError(
                403,
                "Forbidden",
                "Apenas administradores podem resolver chamados.",
            );
        }
        allowedUpdates.status = nextStatus;
    }
    if (updates.resolution !== undefined) {
        allowedUpdates.resolution = String(updates.resolution).trim();
    }
    if (updates.cancelReason !== undefined) {
        allowedUpdates.cancelReason = String(updates.cancelReason).trim();
    }
    if (Array.isArray(updates.interactions)) {
        allowedUpdates.interactions = updates.interactions;
    }

    await docRef.update(allowedUpdates);
    const updatedSnap = await docRef.get();

    return {
        id: updatedSnap.id,
        ...updatedSnap.data(),
    };
}

export async function addInteraction(ticketId, message, user) {
    const cleanMessage = String(message || "").trim();
    if (!cleanMessage) {
        throw createHttpError(
            400,
            "BadRequest",
            "A mensagem da interação é obrigatória.",
        );
    }

    const docRef = db.collection(COLLECTION).doc(ticketId);
    const snap = await docRef.get();

    if (!snap.exists) {
        throw createHttpError(404, "NotFound", "Chamado não encontrado.");
    }

    const current = snap.data() || {};
    const isAdmin = user.role === "admin";
    const isOwner =
        current.requesterId === user.uid || current.createdByUid === user.uid;

    if (!isAdmin && !isOwner) {
        throw createHttpError(403, "Forbidden", "Sem permissão neste chamado.");
    }

    if (current.status === "resolvido" || current.status === "cancelado") {
        throw createHttpError(
            400,
            "BadRequest",
            "Chamados encerrados não aceitam novas interações.",
        );
    }

    const displayName = await resolveUserDisplayName(user);
    const currentInteractions = Array.isArray(current.interactions)
        ? current.interactions
        : [];

    const nextInteractions = [
        ...currentInteractions,
        {
            message: cleanMessage,
            authorUid: user.uid,
            authorName: displayName,
            authorEmail: user.email || "",
            createdAt: new Date().toISOString(),
        },
    ];

    await docRef.update({
        interactions: nextInteractions,
        updatedAt: FieldValue.serverTimestamp(),
    });

    const updatedSnap = await docRef.get();
    return {
        id: updatedSnap.id,
        ...updatedSnap.data(),
    };
}

export async function deleteTicket(ticketId, user) {
    if (user.role !== "admin") {
        throw createHttpError(
            403,
            "Forbidden",
            "Apenas administradores podem excluir chamados.",
        );
    }

    const docRef = db.collection(COLLECTION).doc(ticketId);
    const snap = await docRef.get();

    if (!snap.exists) {
        throw createHttpError(404, "NotFound", "Chamado não encontrado.");
    }

    await docRef.delete();
}
