import { apiFetch } from "./api.js";
import { logout, onAuthChange, getUserRole } from "./auth.js";

const ROLE_LABELS = {
    user: "User",
    agent: "Agent",
    admin: "Admin",
};

const userInfoEl = document.getElementById("user-info");
const logoutBtn = document.getElementById("logout-btn");
const newUserForm = document.getElementById("new-user-form");
const createUserBtn = document.getElementById("create-user-btn");
const formFeedbackEl = document.getElementById("user-form-feedback");
const refreshUsersBtn = document.getElementById("refresh-users-btn");
const usersCountEl = document.getElementById("users-count");
const usersFeedbackEl = document.getElementById("users-feedback");
const usersListEl = document.getElementById("users-list");

function showFeedback(el, message, type = "error") {
    if (!el) return;
    el.textContent = message;
    el.className = `feedback ${type}`;
    el.hidden = false;
}

function hideFeedback(el) {
    if (!el) return;
    el.hidden = true;
    el.textContent = "";
}

function renderUsers(users) {
    usersListEl.innerHTML = "";

    if (usersCountEl) {
        usersCountEl.textContent =
            users.length === 0
                ? "Nenhum usuário encontrado."
                : `Total: ${users.length} usuário(s).`;
    }

    if (users.length === 0) {
        const empty = document.createElement("p");
        empty.className = "empty-state muted";
        empty.textContent = "Nenhum usuário cadastrado.";
        usersListEl.appendChild(empty);
        return;
    }

    users.forEach((u) => {
        const article = document.createElement("article");
        article.className = "ticket-item";

        const header = document.createElement("div");
        header.className = "ticket-header";

        const title = document.createElement("h3");
        title.textContent = u.displayName || u.email || "Sem identificação";

        const badge = document.createElement("span");
        const roleKey = String(u.role || "user").toLowerCase();
        badge.className = `badge role-${roleKey}`;
        badge.textContent = ROLE_LABELS[roleKey] || roleKey;

        header.append(title, badge);

        const meta = document.createElement("p");
        meta.className = "ticket-meta muted";
        meta.textContent = [
            u.email ? `E-mail: ${u.email}` : "",
            u.uid ? `UID: ${u.uid}` : "",
        ]
            .filter(Boolean)
            .join(" • ");

        article.append(header, meta);
        usersListEl.appendChild(article);
    });
}

async function loadUsers() {
    hideFeedback(usersFeedbackEl);
    refreshUsersBtn.disabled = true;

    try {
        const response = await apiFetch("/api/users");
        const list = Array.isArray(response) ? response : response?.data || [];
        renderUsers(list);
    } catch (err) {
        showFeedback(
            usersFeedbackEl,
            err?.message || "Erro ao carregar usuários.",
        );
    } finally {
        refreshUsersBtn.disabled = false;
    }
}

async function handleCreateUser(event) {
    event.preventDefault();
    hideFeedback(formFeedbackEl);

    const formData = new FormData(newUserForm);
    const displayName = String(formData.get("displayName") || "").trim();
    const email = String(formData.get("email") || "").trim();
    const password = String(formData.get("password") || "");
    const role = String(formData.get("role") || "user").trim();

    if (!email || password.length < 6) {
        showFeedback(
            formFeedbackEl,
            "Informe um e-mail válido e senha com no mínimo 6 caracteres.",
        );
        return;
    }

    createUserBtn.disabled = true;
    createUserBtn.textContent = "Criando...";

    try {
        await apiFetch("/api/users", {
            method: "POST",
            body: JSON.stringify({ displayName, email, password, role }),
        });

        newUserForm.reset();
        showFeedback(formFeedbackEl, "Usuário criado com sucesso!", "success");
        await loadUsers();
    } catch (err) {
        showFeedback(formFeedbackEl, err?.message || "Erro ao criar usuário.");
    } finally {
        createUserBtn.disabled = false;
        createUserBtn.textContent = "Criar Usuário";
    }
}

logoutBtn?.addEventListener("click", async () => {
    await logout();
    window.location.href = "./login.html";
});

newUserForm?.addEventListener("submit", handleCreateUser);
refreshUsersBtn?.addEventListener("click", loadUsers);

onAuthChange(async (user) => {
    if (!user) {
        window.location.href = "./login.html";
        return;
    }

    const role = user.role || (await getUserRole(user));
    if (role !== "admin") {
        window.location.href = "./index.html";
        return;
    }

    if (userInfoEl) {
        userInfoEl.textContent = `${user.email} • Perfil: ${role}`;
    }

    await loadUsers();
});
