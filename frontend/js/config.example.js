export const API_BASE_URL = "http://localhost:3210";
export const TICKETS_ENDPOINT = `${API_BASE_URL}/api/tickets`;

// Preencha com o WEB SDK config do projeto Firebase (nunca use o Admin SDK aqui)
export const FIREBASE_WEB_CONFIG = {
    apiKey: "PREENCHA_AQUI_A_API_KEY_DO_FIREBASE",
    authDomain: "PREENCHA_AQUI_O_AUTH_DOMAIN_DO_FIREBASE",
    projectId: "PREENCHA_AQUI_O_PROJECT_ID_DO_FIREBASE",
};

export const ROLES = {
    USER: "user",
    AGENT: "agent",
    ADMIN: "admin",
};
