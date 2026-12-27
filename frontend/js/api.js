import { TICKETS_ENDPOINT, API_BASE_URL } from "./config.js";
import { getIdToken, signOutUser } from "./auth.js";

const DEFAULT_API_BASE_URL =
    typeof API_BASE_URL === "string" && API_BASE_URL
        ? API_BASE_URL.replace(/\/+$/, "")
        : "http://localhost:3210";

async function request(url, options = {}) {
    const token = await getIdToken();
    const headers = {
        "Content-Type": "application/json",
        ...(options.headers || {}),
    };

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(url, { ...options, headers });

    if (response.status === 401) {
        await signOutUser();
        window.location.href = "./login.html";
        throw new Error("Sessão expirada ou não autenticada.");
    }

    if (response.status === 403) {
        throw new Error("Permissão insuficiente para esta operação.");
    }

    if (response.status === 204) {
        return null;
    }

    const data = await response.json().catch(() => null);
    if (!response.ok) {
        throw new Error(
            data?.message || `Erro na requisição (${response.status})`,
        );
    }

    return data;
}

export async function apiFetch(path, options = {}) {
    const normalizedPath = path.startsWith("/") ? path : `/${path}`;
    const url = path.startsWith("http")
        ? path
        : `${DEFAULT_API_BASE_URL}${normalizedPath}`;
    return request(url, options);
}

export const ticketsApi = {
    list: () => request(TICKETS_ENDPOINT),
    getById: (id) => request(`${TICKETS_ENDPOINT}/${encodeURIComponent(id)}`),
    create: (payload) =>
        request(TICKETS_ENDPOINT, {
            method: "POST",
            body: JSON.stringify(payload),
        }),
    update: (id, payload) =>
        request(`${TICKETS_ENDPOINT}/${encodeURIComponent(id)}`, {
            method: "PATCH",
            body: JSON.stringify(payload),
        }),
    remove: (id) =>
        request(`${TICKETS_ENDPOINT}/${encodeURIComponent(id)}`, {
            method: "DELETE",
        }),
};
