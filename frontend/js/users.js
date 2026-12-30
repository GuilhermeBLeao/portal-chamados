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

const editModalEl = document.getElementById("edit-user-modal");
const editFormEl = document.getElementById("edit-user-form");
const editSubtitleEl = document.getElementById("edit-user-subtitle");
const editNameInputEl = document.getElementById("edit-user-name");
const editPasswordInputEl = document.getElementById("edit-user-password");
const editFeedbackEl = document.getElementById("edit-user-feedback");
const cancelEditBtn = document.getElementById("cancel-edit-user");

let editingUser = null;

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

function formatHeaderUserInfo(user, role) {
    const name = String(user?.displayName || "").trim();
    const email = String(user?.email || "").trim();
    return [name, email, `Perfil: ${role}`].filter(Boolean).join(" • ");
}

function openEditUserModal(user) {
    editingUser = user;
    hideFeedback(editFeedbackEl);

    if (editSubtitleEl) {
        editSubtitleEl.textContent = `${user.email || "Sem e-mail"} • UID: ${user.uid}`;
    }
    if (editNameInputEl) {
        editNameInputEl.value = user.displayName || "";
    }
    if (editPasswordInputEl) {
        editPasswordInputEl.value = "";
    }

    if (editModalEl && typeof editModalEl.showModal === "function") {
        editModalEl.showModal();
        editNameInputEl?.focus();
    }
}

cancelEditBtn?.addEventListener("click", () => {
    editingUser = null;
    editModalEl?.close();
});

editModalEl?.addEventListener("cancel", (event) => {
    event.preventDefault();
    editingUser = null;
    editModalEl.close();
});

editFormEl?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!editingUser) return;

    hideFeedback(editFeedbackEl);
    const displayName = String(editNameInputEl?.value || "").trim();
    const password = String(editPasswordInputEl?.value || "");

    if (password && password.length < 6) {
        showFeedback(
            editFeedbackEl,
            "A nova senha deve ter pelo menos 6 caracteres.",
        );
        return;
    }

    const payload = { displayName };
    if (password) {
        payload.password = password;
    }

    const submitBtn = editFormEl.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    try {
        await apiFetch(`/api/users/${encodeURIComponent(editingUser.uid)}`, {
            method: "PATCH",
            body: JSON.stringify(payload),
        });

        editingUser = null;
        editModalEl.close();
        showFeedback(
            formFeedbackEl,
            "Usuário atualizado com sucesso!",
            "success",
        );
        await loadUsers();
    } catch (err) {
        showFeedback(
            editFeedbackEl,
            err?.message || "Erro ao atualizar usuário.",
        );
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
});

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

        const nameText = String(u.displayName || "").trim();
        const title = document.createElement("h3");
        title.textContent = nameText || "Sem nome";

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

        const actions = document.createElement("div");
        actions.className = "ticket-actions";

        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "btn-secondary";
        editBtn.textContent = "Editar";
        editBtn.addEventListener("click", () => openEditUserModal(u));

        actions.appendChild(editBtn);
        article.append(header, meta, actions);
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
        userInfoEl.textContent = formatHeaderUserInfo(user, role);
    }

    await loadUsers();
});
