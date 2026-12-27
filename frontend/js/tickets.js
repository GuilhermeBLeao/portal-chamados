import { onAuthChange, signOutUser } from "./auth.js";
import { ticketsApi } from "./api.js";
import { ROLES } from "./config.js";

const userInfoEl = document.getElementById("user-info");
const logoutBtn = document.getElementById("logout-btn");
const refreshBtn = document.getElementById("refresh-btn");
const createForm = document.getElementById("create-ticket-form");
const feedbackEl = document.getElementById("feedback");
const statusEl = document.getElementById("tickets-status");
const listEl = document.getElementById("tickets-list");

const STATUS_OPTIONS = [
    { value: "aberto", label: "Aberto" },
    { value: "em_andamento", label: "Em andamento" },
    { value: "resolvido", label: "Resolvido" },
    { value: "fechado", label: "Fechado" },
];

const PRIORITY_OPTIONS = [
    { value: "baixa", label: "Baixa" },
    { value: "media", label: "Média" },
    { value: "alta", label: "Alta" },
    { value: "critica", label: "Crítica" },
];

let currentUser = null;

function showFeedback(message, isError = false) {
    feedbackEl.textContent = message;
    feedbackEl.className = isError ? "feedback error" : "feedback success";
    feedbackEl.hidden = false;
}

function clearFeedback() {
    feedbackEl.hidden = true;
    feedbackEl.textContent = "";
}

function canEditTicket(role) {
    return role === ROLES.AGENT || role === ROLES.ADMIN;
}

function canDeleteTicket(role) {
    return role === ROLES.ADMIN;
}

function normalizeTicketsResponse(payload) {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.tickets)) return payload.tickets;
    if (Array.isArray(payload?.data)) return payload.data;
    return [];
}

function createSelect(options, selectedValue, className) {
    const select = document.createElement("select");
    select.className = className;

    for (const opt of options) {
        const option = document.createElement("option");
        option.value = opt.value;
        option.textContent = opt.label;
        if (opt.value === selectedValue) {
            option.selected = true;
        }
        select.appendChild(option);
    }

    return select;
}

function renderTickets(tickets) {
    listEl.innerHTML = "";

    if (!tickets.length) {
        statusEl.textContent = "Nenhum chamado encontrado.";
        statusEl.hidden = false;
        return;
    }

    statusEl.hidden = true;
    const editable = canEditTicket(currentUser?.role);
    const deletable = canDeleteTicket(currentUser?.role);

    for (const ticket of tickets) {
        const article = document.createElement("article");
        article.className = "ticket-item";

        const header = document.createElement("div");
        header.className = "ticket-header";

        const title = document.createElement("h3");
        title.textContent = ticket.title || "(Sem título)";

        const meta = document.createElement("span");
        meta.className = "badge";
        meta.textContent = `Status: ${ticket.status || "aberto"} | Prioridade: ${ticket.priority || "media"}`;

        header.append(title, meta);

        const desc = document.createElement("p");
        desc.textContent = ticket.description || "";

        article.append(header, desc);

        if (editable || deletable) {
            const actions = document.createElement("div");
            actions.className = "ticket-actions";

            if (editable) {
                const statusSelect = createSelect(
                    STATUS_OPTIONS,
                    ticket.status || "aberto",
                    "status-select",
                );
                const prioritySelect = createSelect(
                    PRIORITY_OPTIONS,
                    ticket.priority || "media",
                    "priority-select",
                );
                const saveBtn = document.createElement("button");
                saveBtn.type = "button";
                saveBtn.className = "btn-primary";
                saveBtn.textContent = "Salvar";
                saveBtn.addEventListener("click", async () => {
                    clearFeedback();
                    saveBtn.disabled = true;
                    try {
                        await ticketsApi.update(ticket.id, {
                            status: statusSelect.value,
                            priority: prioritySelect.value,
                        });
                        showFeedback("Chamado atualizado com sucesso.");
                        await loadTickets();
                    } catch (err) {
                        showFeedback(err.message, true);
                    } finally {
                        saveBtn.disabled = false;
                    }
                });
                actions.append(statusSelect, prioritySelect, saveBtn);
            }

            if (deletable) {
                const deleteBtn = document.createElement("button");
                deleteBtn.type = "button";
                deleteBtn.className = "btn-danger";
                deleteBtn.textContent = "Excluir";
                deleteBtn.addEventListener("click", async () => {
                    if (!window.confirm(`Excluir o chamado "${ticket.title}"?`))
                        return;
                    clearFeedback();
                    deleteBtn.disabled = true;
                    try {
                        await ticketsApi.remove(ticket.id);
                        showFeedback("Chamado excluído.");
                        await loadTickets();
                    } catch (err) {
                        showFeedback(err.message, true);
                    } finally {
                        deleteBtn.disabled = false;
                    }
                });
                actions.appendChild(deleteBtn);
            }
            article.appendChild(actions);
        }
        listEl.appendChild(article);
    }
}

async function loadTickets() {
    statusEl.textContent = "Carregando chamados...";
    statusEl.hidden = false;

    try {
        const response = await ticketsApi.list();
        const tickets = normalizeTicketsResponse(response);
        renderTickets(tickets);
    } catch (err) {
        listEl.innerHTML = "";
        statusEl.textContent = "Não foi possível carregar os chamados.";
        showFeedback(err.message, true);
    }
}

createForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearFeedback();

    const title = createForm.title.value.trim();
    const description = createForm.description.value.trim();
    const priority = createForm.priority.value;

    if (title.length < 3 || description.length < 5) {
        showFeedback(
            "Preencha um título (mín. 3 caracteres) e descrição (mín. 5 caracteres).",
            true,
        );
        return;
    }

    const submitBtn = createForm.querySelector('button[type="submit"]');
    submitBtn.disabled = true;

    try {
        await ticketsApi.create({ title, description, priority });
        createForm.reset();
        createForm.priority.value = "media";
        showFeedback("Chamado criado com sucesso.");
        await loadTickets();
    } catch (err) {
        showFeedback(err.message, true);
    } finally {
        submitBtn.disabled = false;
    }
});

refreshBtn.addEventListener("click", () => {
    clearFeedback();
    loadTickets();
});

logoutBtn.addEventListener("click", async () => {
    await signOutUser();
    window.location.href = "./login.html";
});

onAuthChange(async (user) => {
    if (!user) {
        window.location.href = "./login.html";
        return;
    }

    currentUser = user;
    userInfoEl.textContent = `${user.email || user.uid} (${user.role})`;
    await loadTickets();
});
