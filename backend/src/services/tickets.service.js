import { FieldValue } from "firebase-admin/firestore";
import { db } from "../config/firebase.js";

const COLLECTION = "tickets";

export async function listTickets(user) {
    const ref = db.collection(COLLECTION);
    const snapshot =
        user.role === "agent" || user.role === "admin"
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
    const isStaff = user.role === "agent" || user.role === "admin";
    if (!isStaff && data.requesterId !== user.uid) {
        const err = new Error("Acesso negado a este chamado");
        err.statusCode = 403;
        err.code = "Forbidden";
        throw err;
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
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
    };

    const ref = await db.collection(COLLECTION).add(docData);
    const created = await ref.get();
    return { id: created.id, ...created.data() };
}

export async function updateTicket(id, payload) {
    const ref = db.collection(COLLECTION).doc(id);
    const existing = await ref.get();
    if (!existing.exists) {
        return null;
    }

    const updates = { updatedAt: FieldValue.serverTimestamp() };
    if (payload.status !== undefined) updates.status = payload.status;
    if (payload.priority !== undefined) updates.priority = payload.priority;

    await ref.update(updates);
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
