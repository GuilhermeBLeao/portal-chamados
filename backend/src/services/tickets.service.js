import { FieldValue } from "firebase-admin/firestore";
import { db } from "../config/firebase.js";

const COLLECTION = "tickets";

function createHttpError(statusCode, code, message) {
    const err = new Error(message);
    err.statusCode = statusCode;
    err.code = code;
    return err;
}

function isAdminUser(user) {
    return user?.role === "admin";
}

function isOwnerUser(ticketData, user) {
    if (!user) return false;
    if (ticketData?.requesterId && ticketData.requesterId === user.uid) {
        return true;
    }
    const ownerEmail = String(ticketData?.requesterEmail || "").toLowerCase();
    const userEmail = String(user?.email || "").toLowerCase();
    return Boolean(ownerEmail && userEmail && ownerEmail === userEmail);
}

export async function listTickets(user) {
    const ref = db.collection(COLLECTION);
    const snapshot = isAdminUser(user)
        ? await ref.orderBy("createdAt", "desc").get()
        : await ref
              .where("requesterId", "==", user.uid)
              .orderBy("createdAt", "desc")
              .get();

    return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
}

export async function getTicketById(id, user) {
    const doc = await db.collection(COLLECTION).doc(id).get();
    if (!doc.exists) {
        return null;
    }

    const data = doc.data();
    if (!isAdminUser(user) && !isOwnerUser(data, user)) {
        throw createHttpError(403, "Forbidden", "Acesso negado a este chamado");
    }

    return { id: doc.id, ...data };
}

export async function createTicket(payload, user) {
    const docData = {
        title: payload.title,
        description: payload.description,
        priority: payload.priority,
        status: "aberto",
        requesterId: user.uid,
        requesterEmail: user.email,
        interactions: [],
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
    };

    const ref = await db.collection(COLLECTION).add(docData);
    const created = await ref.get();
    return { id: created.id, ...created.data() };
}

export async function updateTicket(id, payload, user) {
    const ref = db.collection(COLLECTION).doc(id);
    const existing = await ref.get();
    if (!existing.exists) {
        return null;
    }

    const currentData = existing.data();
    const admin = isAdminUser(user);
    const owner = isOwnerUser(currentData, user);

    if (!admin && !owner) {
        throw createHttpError(
            403,
            "Forbidden",
            "Apenas o solicitante ou um administrador pode alterar este chamado.",
        );
    }

    if (payload.status === "resolvido" || payload.resolution !== undefined) {
        if (!admin) {
            throw createHttpError(
                403,
                "Forbidden",
                "Apenas um administrador pode resolver chamados.",
            );
        }
    }

    if (
        (payload.status === "resolvido" || payload.status === "cancelado") &&
        (currentData.status === "resolvido" ||
            currentData.status === "cancelado")
    ) {
        throw createHttpError(
            400,
            "BadRequest",
            "Não é possível alterar um chamado já resolvido ou cancelado.",
        );
    }

    const updates = { updatedAt: FieldValue.serverTimestamp() };

    if (payload.title !== undefined) updates.title = payload.title.trim();
    if (payload.description !== undefined) {
        updates.description = payload.description.trim();
    }
    if (payload.status !== undefined) updates.status = payload.status;
    if (payload.priority !== undefined) updates.priority = payload.priority;
    if (payload.resolution !== undefined) {
        updates.resolution = String(payload.resolution).trim();
    }
    if (payload.cancelReason !== undefined) {
        updates.cancelReason = String(payload.cancelReason).trim();
    }
    if (payload.interactions !== undefined) {
        updates.interactions = payload.interactions;
    }

    await ref.update(updates);
    const updated = await ref.get();
    return { id: updated.id, ...updated.data() };
}

export async function addTicketInteraction(id, message, user) {
    const ref = db.collection(COLLECTION).doc(id);
    const existing = await ref.get();
    if (!existing.exists) {
        return null;
    }

    const currentData = existing.data();
    if (!isAdminUser(user) && !isOwnerUser(currentData, user)) {
        throw createHttpError(
            403,
            "Forbidden",
            "Apenas o solicitante ou um administrador pode registrar interações.",
        );
    }

    const entry = {
        message: String(message).trim(),
        authorEmail: user?.email || "",
        authorId: user?.uid || "",
        createdAt: new Date().toISOString(),
    };

    await ref.update({
        interactions: FieldValue.arrayUnion(entry),
        updatedAt: FieldValue.serverTimestamp(),
    });

    const updated = await ref.get();
    return { id: updated.id, ...updated.data() };
}

export async function deleteTicket(id) {
    const ref = db.collection(COLLECTION).doc(id);
    const existing = await ref.get();
    if (!existing.exists) {
        return false;
    }
    await ref.delete();
    return true;
}
