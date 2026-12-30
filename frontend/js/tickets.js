import { apiFetch } from "./api.js";
import { logout, onAuthChange, getUserRole } from "./auth.js";

const STATUS_LABELS = {
    aberto: "Aberto",
    em_andamento: "Em andamento",
    resolvido: "Resolvido",
    cancelado: "Cancelado",
    open: "Aberto",
    in_progress: "Em andamento",
    resolved: "Resolvido",
    closed: "Cancelado",
};

const STATUS_ALIASES = {
    aberto: "aberto",
    open: "aberto",
    em_andamento: "em_andamento",
    "em andamento": "em_andamento",
    in_progress: "em_andamento",
    resolvido: "resolvido",
    resolved: "resolvido",
    cancelado: "cancelado",
    cancelled: "cancelado",
    canceled: "cancelado",
    closed: "cancelado",
};

const PRIORITY_LABELS = {
    baixa: "Baixa",
    media: "Média",
    alta: "Alta",
    critica: "Crítica",
};

const PRIORITY_ALIASES = {
    baixa: "baixa",
    low: "baixa",
    media: "media",
    média: "media",
    medium: "media",
    alta: "alta",
    high: "alta",
    critica: "critica",
    crítica: "critica",
    urgent: "critica",
};

let currentUser = null;
let currentRole = "user";
let allTickets = [];

let pendingResolveContext = null;
let pendingEditContext = null;
let pendingInteractionContext = null;
let pendingCancelContext = null;

const filterState = {
    search: "",
    status: "",
    priority: "",
};

const userInfoEl = document.getElementById("user-info");
const manageUsersLinkEl = document.getElementById("manage-users-link");
const logoutBtn = document.getElementById("logout-btn");
const newTicketForm = document.getElementById("new-ticket-form");
const createTicketBtn = document.getElementById("create-ticket-btn");
const formFeedbackEl = document.getElementById("form-feedback");
const refreshTicketsBtn = document.getElementById("refresh-tickets-btn");
const ticketsCountEl = document.getElementById("tickets-count");
const ticketsFeedbackEl = document.getElementById("tickets-feedback");
const ticketsListEl = document.getElementById("tickets-list");
const searchInput = document.getElementById("ticket-search");
const statusSelect = document.getElementById("filter-status");
const prioritySelect = document.getElementById("filter-priority");
const clearFiltersBtn = document.getElementById("clear-filters");

if (manageUsersLinkEl) {
    manageUsersLinkEl.hidden = true;
    manageUsersLinkEl.style.display = "none";
}

// Modais
const resolveModalEl = document.getElementById("resolve-ticket-modal");
const resolveFormEl = document.getElementById("resolve-ticket-form");
const resolveSubtitleEl = document.getElementById("resolve-ticket-subtitle");
const resolutionInputEl = document.getElementById("ticket-resolution");
const resolveFeedbackEl = document.getElementById("resolve-modal-feedback");
const cancelResolveBtn = document.getElementById("cancel-resolve-ticket");

const editModalEl = document.getElementById("edit-ticket-modal");
const editFormEl = document.getElementById("edit-ticket-form");
const editSubtitleEl = document.getElementById("edit-ticket-subtitle");
const editTitleInputEl = document.getElementById("edit-ticket-title");
const editPriorityInputEl = document.getElementById("edit-ticket-priority");
const editDescriptionInputEl = document.getElementById(
    "edit-ticket-description",
);
const editFeedbackEl = document.getElementById("edit-modal-feedback");
const cancelEditBtn = document.getElementById("cancel-edit-ticket");

const interactionModalEl = document.getElementById("interaction-ticket-modal");
const interactionFormEl = document.getElementById("interaction-ticket-form");
const interactionSubtitleEl = document.getElementById(
    "interaction-ticket-subtitle",
);
const interactionInputEl = document.getElementById("ticket-interaction-text");
const interactionFeedbackEl = document.getElementById(
    "interaction-modal-feedback",
);
const cancelInteractionBtn = document.getElementById(
    "cancel-interaction-ticket",
);

const cancelModalEl = document.getElementById("cancel-ticket-modal");
const cancelFormEl = document.getElementById("cancel-ticket-form");
const cancelSubtitleEl = document.getElementById("cancel-ticket-subtitle");
const cancelReasonInputEl = document.getElementById("ticket-cancel-reason");
const cancelFeedbackEl = document.getElementById("cancel-modal-feedback");
const keepTicketBtn = document.getElementById("keep-ticket-btn");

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

function normalizeText(value = "") {
    return String(value)
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .trim();
}

function normalizeStatus(value, fallback = "aberto") {
    const raw = String(value || "")
        .trim()
        .toLowerCase();
    return STATUS_ALIASES[raw] || fallback;
}

function normalizePriority(value, fallback = "media") {
    const raw = String(value || "")
        .trim()
        .toLowerCase();
    return PRIORITY_ALIASES[raw] || fallback;
}

function formatDate(value) {
    if (!value) return "";

    let date;
    if (typeof value === "object") {
        const seconds = value._seconds ?? value.seconds;
        if (typeof seconds !== "number") return "";
        const nanos = value._nanoseconds ?? value.nanoseconds ?? 0;
        date = new Date(seconds * 1000 + Math.floor(nanos / 1e6));
    } else {
        date = new Date(value);
    }

    if (Number.isNaN(date.getTime())) return "";
    return date.toLocaleString("pt-BR", {
        dateStyle: "short",
        timeStyle: "short",
    });
}

function getRequesterEmail(ticket) {
    return ticket.createdByEmail || ticket.requesterEmail || "";
}

function getRequesterDisplayName(ticket) {
    const savedName = String(
        ticket.createdByName || ticket.requesterName || "",
    ).trim();
    if (savedName) return savedName;

    if (isTicketOwner(ticket) && currentUser?.displayName) {
        return String(currentUser.displayName).trim();
    }

    return getRequesterEmail(ticket);
}

function formatHeaderUserInfo(user, role) {
    const name = String(user?.displayName || "").trim();
    const email = String(user?.email || "").trim();
    return [name, email, `Perfil: ${role}`].filter(Boolean).join(" • ");
}

function isAdminUser() {
    return currentRole === "admin";
}

function isTerminalStatus(ticket) {
    const status = normalizeStatus(ticket.status, "aberto");
    return status === "resolvido" || status === "cancelado";
}

function isTicketOwner(ticket) {
    if (!currentUser) return false;
    const ownerIds = [ticket.requesterId, ticket.createdByUid, ticket.userId]
        .filter(Boolean)
        .map(String);
    if (ownerIds.includes(String(currentUser.uid))) return true;

    const ownerEmail = getRequesterEmail(ticket).toLowerCase();
    const currentEmail = String(currentUser.email || "").toLowerCase();
    return Boolean(ownerEmail && currentEmail && ownerEmail === currentEmail);
}

function canOperateTicket(ticket) {
    if (isTerminalStatus(ticket)) return false;
    return isAdminUser() || isTicketOwner(ticket);
}

function canChangeStatusOrPriority(ticket) {
    return canOperateTicket(ticket);
}

function canEditTicket(ticket) {
    return canOperateTicket(ticket);
}

function canInteractTicket(ticket) {
    return canOperateTicket(ticket);
}

function canResolveTicket(ticket) {
    if (isTerminalStatus(ticket)) return false;
    return isAdminUser();
}

function canCancelTicket(ticket) {
    return canOperateTicket(ticket);
}

function canDeleteTickets() {
    return isAdminUser();
}

function getFilteredTickets() {
    const query = normalizeText(filterState.search);

    return allTickets.filter((ticket) => {
        const ticketStatus = normalizeStatus(ticket.status, "");
        const ticketPriority = normalizePriority(ticket.priority, "");

        const matchesStatus =
            !filterState.status || ticketStatus === filterState.status;
        const matchesPriority =
            !filterState.priority || ticketPriority === filterState.priority;

        if (!matchesStatus || !matchesPriority) return false;
        if (!query) return true;

        const requesterName = getRequesterDisplayName(ticket);
        const requesterEmail = getRequesterEmail(ticket);
        const interactionsText = Array.isArray(ticket.interactions)
            ? ticket.interactions
                  .map(
                      (i) =>
                          `${i?.message || i?.text || ""} ${i?.authorName || ""}`,
                  )
                  .join(" ")
            : "";
        const haystack = normalizeText(
            `${ticket.title ?? ""} ${ticket.description ?? ""} ${ticket.resolution ?? ""} ${ticket.cancelReason ?? ""} ${interactionsText} ${ticket.id ?? ""} ${requesterName} ${requesterEmail}`,
        );
        return haystack.includes(query);
    });
}

function updateTicketsCount(visibleCount, totalCount) {
    if (!ticketsCountEl) return;

    if (totalCount === 0) {
        ticketsCountEl.textContent = "Nenhum chamado cadastrado.";
        return;
    }

    const hasActiveFilter = Boolean(
        filterState.search.trim() || filterState.status || filterState.priority,
    );

    ticketsCountEl.textContent = hasActiveFilter
        ? `Exibindo ${visibleCount} de ${totalCount} chamados.`
        : `Total: ${totalCount} chamado(s).`;
}

function renderEmptyState(message) {
    ticketsListEl.innerHTML = "";
    const emptyEl = document.createElement("p");
    emptyEl.className = "empty-state muted";
    emptyEl.textContent = message;
    ticketsListEl.appendChild(emptyEl);
}

function createSelect(optionsMap, selectedValue, ariaLabel) {
    const select = document.createElement("select");
    select.setAttribute("aria-label", ariaLabel);

    Object.entries(optionsMap).forEach(([value, label]) => {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = label;
        if (value === selectedValue) option.selected = true;
        select.appendChild(option);
    });

    return select;
}

function setupModalDismiss(modalEl, cancelBtn, onCancel) {
    cancelBtn?.addEventListener("click", () => {
        modalEl?.close();
        onCancel();
    });

    modalEl?.addEventListener("cancel", (event) => {
        event.preventDefault();
        modalEl.close();
        onCancel();
    });
}

setupModalDismiss(resolveModalEl, cancelResolveBtn, () => {
    const ctx = pendingResolveContext;
    pendingResolveContext = null;
    ctx?.onDone(false);
});

setupModalDismiss(editModalEl, cancelEditBtn, () => {
    const ctx = pendingEditContext;
    pendingEditContext = null;
    ctx?.onDone(false);
});

setupModalDismiss(interactionModalEl, cancelInteractionBtn, () => {
    const ctx = pendingInteractionContext;
    pendingInteractionContext = null;
    ctx?.onDone(false);
});

setupModalDismiss(cancelModalEl, keepTicketBtn, () => {
    const ctx = pendingCancelContext;
    pendingCancelContext = null;
    ctx?.onDone(false);
});

function openResolveModal(ticket, nextPriority, onDone) {
    if (!resolveModalEl || typeof resolveModalEl.showModal !== "function") {
        const solution = window.prompt(
            `Informe a solução para resolver o chamado "${ticket.title}":`,
            ticket.resolution || "",
        );
        if (!solution || !solution.trim()) {
            onDone(false);
            return;
        }
        handleUpdateTicket(ticket.id, {
            status: "resolvido",
            priority: nextPriority,
            resolution: solution.trim(),
        })
            .then(() => onDone(true))
            .catch((err) => {
                showFeedback(
                    ticketsFeedbackEl,
                    err?.message || "Erro ao resolver chamado.",
                );
                onDone(false);
            });
        return;
    }

    pendingResolveContext = { ticket, nextPriority, onDone };
    hideFeedback(resolveFeedbackEl);
    if (resolveSubtitleEl) {
        resolveSubtitleEl.textContent = ticket.title || "Sem título";
    }
    if (resolutionInputEl) {
        resolutionInputEl.value = ticket.resolution || "";
    }
    resolveModalEl.showModal();
    resolutionInputEl?.focus();
}

resolveFormEl?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!pendingResolveContext) return;

    const resolution = String(resolutionInputEl?.value || "").trim();
    if (!resolution) {
        showFeedback(resolveFeedbackEl, "Informe a solução antes de resolver.");
        return;
    }

    const { ticket, nextPriority, onDone } = pendingResolveContext;
    const submitBtn = resolveFormEl.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    try {
        await handleUpdateTicket(ticket.id, {
            status: "resolvido",
            priority: nextPriority,
            resolution,
        });
        pendingResolveContext = null;
        resolveModalEl.close();
        onDone(true);
    } catch (err) {
        showFeedback(
            resolveFeedbackEl,
            err?.message || "Erro ao resolver o chamado.",
        );
        onDone(false);
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
});

function openEditModal(ticket, onDone) {
    if (!editModalEl || typeof editModalEl.showModal !== "function") {
        onDone(false);
        return;
    }

    pendingEditContext = { ticket, onDone };
    hideFeedback(editFeedbackEl);
    if (editSubtitleEl) {
        editSubtitleEl.textContent = ticket.title || "";
    }
    if (editTitleInputEl) editTitleInputEl.value = ticket.title || "";
    if (editPriorityInputEl) {
        editPriorityInputEl.value = normalizePriority(ticket.priority, "media");
    }
    if (editDescriptionInputEl) {
        editDescriptionInputEl.value = ticket.description || "";
    }
    editModalEl.showModal();
    editTitleInputEl?.focus();
}

editFormEl?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!pendingEditContext) return;

    const title = String(editTitleInputEl?.value || "").trim();
    const description = String(editDescriptionInputEl?.value || "").trim();
    const priority = normalizePriority(editPriorityInputEl?.value, "media");

    if (!title || !description) {
        showFeedback(editFeedbackEl, "Preencha título e descrição.");
        return;
    }

    const { ticket, onDone } = pendingEditContext;
    const submitBtn = editFormEl.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    try {
        await handleUpdateTicket(ticket.id, { title, description, priority });
        pendingEditContext = null;
        editModalEl.close();
        onDone(true);
    } catch (err) {
        showFeedback(editFeedbackEl, err?.message || "Erro ao editar chamado.");
        onDone(false);
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
});

function openInteractionModal(ticket, onDone) {
    if (
        !interactionModalEl ||
        typeof interactionModalEl.showModal !== "function"
    ) {
        onDone(false);
        return;
    }

    pendingInteractionContext = { ticket, onDone };
    hideFeedback(interactionFeedbackEl);
    if (interactionSubtitleEl) {
        interactionSubtitleEl.textContent = ticket.title || "Sem título";
    }
    if (interactionInputEl) interactionInputEl.value = "";
    interactionModalEl.showModal();
    interactionInputEl?.focus();
}

interactionFormEl?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!pendingInteractionContext) return;

    const message = String(interactionInputEl?.value || "").trim();
    if (!message) {
        showFeedback(
            interactionFeedbackEl,
            "Descreva a interação antes de salvar.",
        );
        return;
    }

    const { ticket, onDone } = pendingInteractionContext;
    const submitBtn = interactionFormEl.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    try {
        await handleAddInteraction(ticket.id, message);
        pendingInteractionContext = null;
        interactionModalEl.close();
        onDone(true);
    } catch (err) {
        showFeedback(
            interactionFeedbackEl,
            err?.message || "Erro ao registrar interação.",
        );
        onDone(false);
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
});

function openCancelModal(ticket, onDone) {
    if (!cancelModalEl || typeof cancelModalEl.showModal !== "function") {
        onDone(false);
        return;
    }

    pendingCancelContext = { ticket, onDone };
    hideFeedback(cancelFeedbackEl);
    if (cancelSubtitleEl) {
        cancelSubtitleEl.textContent = ticket.title || "Sem título";
    }
    if (cancelReasonInputEl) cancelReasonInputEl.value = "";
    cancelModalEl.showModal();
    cancelReasonInputEl?.focus();
}

cancelFormEl?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!pendingCancelContext) return;

    const cancelReason = String(cancelReasonInputEl?.value || "").trim();
    if (!cancelReason) {
        showFeedback(cancelFeedbackEl, "Informe o motivo do cancelamento.");
        return;
    }

    const { ticket, onDone } = pendingCancelContext;
    const submitBtn = cancelFormEl.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    try {
        await handleUpdateTicket(ticket.id, {
            status: "cancelado",
            cancelReason,
        });
        pendingCancelContext = null;
        cancelModalEl.close();
        onDone(true);
    } catch (err) {
        showFeedback(
            cancelFeedbackEl,
            err?.message || "Erro ao cancelar chamado.",
        );
        onDone(false);
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
});

function resolveInteractionAuthorName(entry, ticket) {
    const directName = String(entry?.authorName || "").trim();
    if (directName) return directName;

    const entryUid = String(entry?.authorUid || "").trim();
    if (entryUid && currentUser?.uid && entryUid === String(currentUser.uid)) {
        const currentName = String(currentUser?.displayName || "").trim();
        if (currentName) return currentName;
    }

    const entryEmail = String(entry?.authorEmail || entry?.author || "")
        .trim()
        .toLowerCase();
    const currentEmail = String(currentUser?.email || "")
        .trim()
        .toLowerCase();

    if (entryEmail && currentEmail && entryEmail === currentEmail) {
        const currentName = String(currentUser?.displayName || "").trim();
        if (currentName) return currentName;
    }

    const requesterEmail = getRequesterEmail(ticket).trim().toLowerCase();
    if (entryEmail && requesterEmail && entryEmail === requesterEmail) {
        const requesterName = String(
            ticket.createdByName || ticket.requesterName || "",
        ).trim();
        if (requesterName) return requesterName;
    }

    return entry?.authorEmail || entry?.author || "";
}

function renderInteractions(ticket) {
    const interactions = Array.isArray(ticket.interactions)
        ? ticket.interactions
        : [];
    if (interactions.length === 0) return null;

    const wrapper = document.createElement("div");
    wrapper.className = "ticket-interactions";

    const heading = document.createElement("p");
    heading.className = "ticket-interactions-title";
    heading.textContent = `Interações (${interactions.length})`;
    wrapper.appendChild(heading);

    const list = document.createElement("ul");
    list.className = "interaction-list";

    interactions.forEach((entry) => {
        const li = document.createElement("li");
        li.className = "interaction-item";

        const text = document.createElement("p");
        text.textContent = entry?.message || entry?.text || "";

        const meta = document.createElement("span");
        meta.className = "interaction-meta";
        const dateLabel = formatDate(entry?.createdAt);
        const author = resolveInteractionAuthorName(entry, ticket);
        meta.textContent = [author, dateLabel].filter(Boolean).join(" • ");

        li.append(text);
        if (meta.textContent) li.append(meta);
        list.appendChild(li);
    });

    wrapper.appendChild(list);
    return wrapper;
}

function renderTickets(tickets) {
    ticketsListEl.innerHTML = "";

    tickets.forEach((ticket) => {
        const article = document.createElement("article");
        article.className = "ticket-item";
        article.dataset.id = ticket.id;

        const header = document.createElement("div");
        header.className = "ticket-header";

        const title = document.createElement("h3");
        title.textContent = ticket.title || "Sem título";

        const badges = document.createElement("div");
        badges.className = "badges";

        const statusKey = normalizeStatus(ticket.status, "aberto");
        const statusBadge = document.createElement("span");
        statusBadge.className = `badge status-${statusKey}`;
        statusBadge.textContent =
            STATUS_LABELS[statusKey] || ticket.status || "Aberto";

        const priorityKey = normalizePriority(ticket.priority, "media");
        const priorityBadge = document.createElement("span");
        priorityBadge.className = `badge priority-${priorityKey}`;
        priorityBadge.textContent = PRIORITY_LABELS[priorityKey] || "Média";

        badges.append(statusBadge, priorityBadge);
        header.append(title, badges);

        const description = document.createElement("p");
        description.className = "ticket-description";
        description.textContent = ticket.description || "";

        const requesterName = getRequesterDisplayName(ticket);
        const meta = document.createElement("p");
        meta.className = "ticket-meta muted";
        const createdAt = formatDate(ticket.createdAt);
        meta.textContent = [
            requesterName ? `Solicitante: ${requesterName}` : "",
            createdAt ? `Criado em: ${createdAt}` : "",
        ]
            .filter(Boolean)
            .join(" • ");

        article.append(header, description, meta);

        if (statusKey === "resolvido" && ticket.resolution) {
            const resolutionEl = document.createElement("p");
            resolutionEl.className = "ticket-resolution";
            resolutionEl.textContent = `Solução: ${ticket.resolution}`;
            article.appendChild(resolutionEl);
        }

        if (statusKey === "cancelado" && ticket.cancelReason) {
            const cancelEl = document.createElement("p");
            cancelEl.className = "ticket-cancel-reason";
            cancelEl.textContent = `Motivo do cancelamento: ${ticket.cancelReason}`;
            article.appendChild(cancelEl);
        }

        const interactionsEl = renderInteractions(ticket);
        if (interactionsEl) article.appendChild(interactionsEl);

        const showStatusControls = canChangeStatusOrPriority(ticket);
        const showEdit = canEditTicket(ticket);
        const showInteract = canInteractTicket(ticket);
        const showResolve = canResolveTicket(ticket);
        const showCancel = canCancelTicket(ticket);
        const showDelete = canDeleteTickets();

        if (
            showStatusControls ||
            showEdit ||
            showInteract ||
            showResolve ||
            showCancel ||
            showDelete
        ) {
            const actions = document.createElement("div");
            actions.className = "ticket-actions";

            if (showStatusControls) {
                const statusOptions = {
                    aberto: "Aberto",
                    em_andamento: "Em andamento",
                };
                const currentSelectableStatus =
                    statusKey === "em_andamento" ? "em_andamento" : "aberto";

                const statusControl = createSelect(
                    statusOptions,
                    currentSelectableStatus,
                    "Alterar status do chamado",
                );
                const priorityControl = createSelect(
                    PRIORITY_LABELS,
                    priorityKey,
                    "Alterar prioridade do chamado",
                );

                const saveStatusBtn = document.createElement("button");
                saveStatusBtn.type = "button";
                saveStatusBtn.className = "btn-secondary";
                saveStatusBtn.textContent = "Salvar status";

                saveStatusBtn.addEventListener("click", async () => {
                    saveStatusBtn.disabled = true;
                    saveStatusBtn.textContent = "Salvando...";
                    hideFeedback(ticketsFeedbackEl);

                    try {
                        await handleUpdateTicket(ticket.id, {
                            status: normalizeStatus(statusControl.value),
                            priority: normalizePriority(priorityControl.value),
                        });
                    } catch (err) {
                        showFeedback(
                            ticketsFeedbackEl,
                            err?.message || "Erro ao atualizar chamado.",
                        );
                    } finally {
                        saveStatusBtn.disabled = false;
                        saveStatusBtn.textContent = "Salvar status";
                    }
                });

                actions.append(statusControl, priorityControl, saveStatusBtn);
            }

            if (showEdit) {
                const editBtn = document.createElement("button");
                editBtn.type = "button";
                editBtn.className = "btn-secondary";
                editBtn.textContent = "Editar";
                editBtn.addEventListener("click", () => {
                    editBtn.disabled = true;
                    openEditModal(ticket, () => {
                        editBtn.disabled = false;
                    });
                });
                actions.appendChild(editBtn);
            }

            if (showInteract) {
                const interactionBtn = document.createElement("button");
                interactionBtn.type = "button";
                interactionBtn.className = "btn-secondary";
                interactionBtn.textContent = "Interação";
                interactionBtn.addEventListener("click", () => {
                    interactionBtn.disabled = true;
                    openInteractionModal(ticket, () => {
                        interactionBtn.disabled = false;
                    });
                });
                actions.appendChild(interactionBtn);
            }

            if (showResolve) {
                const resolveBtn = document.createElement("button");
                resolveBtn.type = "button";
                resolveBtn.className = "btn-success";
                resolveBtn.textContent = "Resolver";
                resolveBtn.addEventListener("click", () => {
                    resolveBtn.disabled = true;
                    openResolveModal(ticket, priorityKey, () => {
                        resolveBtn.disabled = false;
                    });
                });
                actions.appendChild(resolveBtn);
            }

            if (showCancel) {
                const cancelBtn = document.createElement("button");
                cancelBtn.type = "button";
                cancelBtn.className = "btn-danger";
                cancelBtn.textContent = "Cancelar chamado";
                cancelBtn.addEventListener("click", () => {
                    cancelBtn.disabled = true;
                    openCancelModal(ticket, () => {
                        cancelBtn.disabled = false;
                    });
                });
                actions.appendChild(cancelBtn);
            }

            if (showDelete) {
                const deleteBtn = document.createElement("button");
                deleteBtn.type = "button";
                deleteBtn.className = "btn-danger";
                deleteBtn.textContent = "Excluir";

                deleteBtn.addEventListener("click", async () => {
                    const confirmed = window.confirm(
                        `Deseja realmente excluir o chamado "${ticket.title}"?`,
                    );
                    if (!confirmed) return;

                    deleteBtn.disabled = true;
                    deleteBtn.textContent = "Excluindo...";
                    hideFeedback(ticketsFeedbackEl);

                    try {
                        await handleDeleteTicket(ticket.id);
                    } catch (err) {
                        showFeedback(
                            ticketsFeedbackEl,
                            err?.message || "Erro ao excluir chamado.",
                        );
                        deleteBtn.disabled = false;
                        deleteBtn.textContent = "Excluir";
                    }
                });
                actions.appendChild(deleteBtn);
            }

            article.appendChild(actions);
        }

        ticketsListEl.appendChild(article);
    });
}

function applyFiltersAndRender() {
    const filtered = getFilteredTickets();
    updateTicketsCount(filtered.length, allTickets.length);

    if (allTickets.length === 0) {
        renderEmptyState("Nenhum chamado encontrado.");
        return;
    }

    if (filtered.length === 0) {
        renderEmptyState(
            "Nenhum chamado corresponde aos filtros selecionados.",
        );
        return;
    }
    renderTickets(filtered);
}

async function loadTickets() {
    hideFeedback(ticketsFeedbackEl);
    refreshTicketsBtn.disabled = true;

    try {
        const data = await apiFetch("/api/tickets");
        const rawList = Array.isArray(data)
            ? data
            : data?.data ||
              data?.tickets ||
              data?.items ||
              data?.chamados ||
              [];

        allTickets = rawList.map((ticket) => ({
            ...ticket,
            id: ticket.id ?? ticket.docId ?? ticket._id ?? "",
            interactions: Array.isArray(ticket.interactions)
                ? ticket.interactions
                : [],
        }));
        applyFiltersAndRender();
    } catch (err) {
        showFeedback(
            ticketsFeedbackEl,
            err?.message || "Não foi possível carregar os chamados.",
        );
    } finally {
        refreshTicketsBtn.disabled = false;
    }
}

async function handleCreateTicket(event) {
    event.preventDefault();
    hideFeedback(formFeedbackEl);

    const formData = new FormData(newTicketForm);
    const title = String(formData.get("title") || "").trim();
    const description = String(formData.get("description") || "").trim();
    const priority = normalizePriority(formData.get("priority"), "media");

    if (!title || !description) {
        showFeedback(formFeedbackEl, "Preencha título e descrição do chamado.");
        return;
    }

    createTicketBtn.disabled = true;
    createTicketBtn.textContent = "Enviando...";

    try {
        await apiFetch("/api/tickets", {
            method: "POST",
            body: JSON.stringify({ title, description, priority }),
        });

        newTicketForm.reset();
        showFeedback(formFeedbackEl, "Chamado criado com sucesso!", "success");
        await loadTickets();
    } catch (err) {
        showFeedback(
            formFeedbackEl,
            err?.message || "Erro ao criar o chamado.",
        );
    } finally {
        createTicketBtn.disabled = false;
        createTicketBtn.textContent = "Abrir Chamado";
    }
}

async function handleUpdateTicket(ticketId, updates) {
    const updated = await apiFetch(`/api/tickets/${ticketId}`, {
        method: "PATCH",
        body: JSON.stringify(updates),
    });

    const updatedItem = updated?.data || updated || {};

    allTickets = allTickets.map((item) =>
        item.id === ticketId
            ? {
                  ...item,
                  ...updates,
                  ...updatedItem,
                  interactions: Array.isArray(updatedItem.interactions)
                      ? updatedItem.interactions
                      : item.interactions,
              }
            : item,
    );
    applyFiltersAndRender();
}

async function handleAddInteraction(ticketId, message) {
    const newEntry = {
        message,
        authorName: String(currentUser?.displayName || "").trim(),
        authorEmail: currentUser?.email || "",
        createdAt: new Date().toISOString(),
    };

    try {
        const response = await apiFetch(
            `/api/tickets/${ticketId}/interactions`,
            {
                method: "POST",
                body: JSON.stringify({ message }),
            },
        );

        const updatedTicket = response?.data || response;
        if (updatedTicket && Array.isArray(updatedTicket.interactions)) {
            allTickets = allTickets.map((item) =>
                item.id === ticketId
                    ? { ...item, interactions: updatedTicket.interactions }
                    : item,
            );
            applyFiltersAndRender();
            return;
        }
    } catch (err) {
        const isNotFound =
            err?.status === 404 ||
            /rota n[aã]o encontrada|not found|404/i.test(
                String(err?.message || ""),
            );
        if (!isNotFound) throw err;
    }

    const currentTicket = allTickets.find((item) => item.id === ticketId);
    const nextInteractions = [...(currentTicket?.interactions || []), newEntry];

    await handleUpdateTicket(ticketId, { interactions: nextInteractions });
}

async function handleDeleteTicket(ticketId) {
    await apiFetch(`/api/tickets/${ticketId}`, {
        method: "DELETE",
    });

    allTickets = allTickets.filter((item) => item.id !== ticketId);
    applyFiltersAndRender();
}

function bindFilterEvents() {
    searchInput?.addEventListener("input", (event) => {
        filterState.search = event.target.value;
        applyFiltersAndRender();
    });

    statusSelect?.addEventListener("change", (event) => {
        filterState.status = normalizeStatus(event.target.value, "");
        applyFiltersAndRender();
    });

    prioritySelect?.addEventListener("change", (event) => {
        filterState.priority = normalizePriority(event.target.value, "");
        applyFiltersAndRender();
    });

    clearFiltersBtn?.addEventListener("click", () => {
        filterState.search = "";
        filterState.status = "";
        filterState.priority = "";

        if (searchInput) searchInput.value = "";
        if (statusSelect) statusSelect.value = "";
        if (prioritySelect) prioritySelect.value = "";

        applyFiltersAndRender();
    });
}

logoutBtn?.addEventListener("click", async () => {
    await logout();
    window.location.href = "./login.html";
});

newTicketForm?.addEventListener("submit", handleCreateTicket);
refreshTicketsBtn?.addEventListener("click", loadTickets);
bindFilterEvents();

onAuthChange(async (user) => {
    if (!user) {
        window.location.href = "./login.html";
        return;
    }

    currentUser = user;
    const rawRole = user.role || (await getUserRole(user));
    currentRole = String(rawRole || "user")
        .trim()
        .toLowerCase();

    if (userInfoEl) {
        userInfoEl.textContent = formatHeaderUserInfo(currentUser, currentRole);
    }

    if (manageUsersLinkEl) {
        const isAdmin = currentRole === "admin";
        manageUsersLinkEl.hidden = !isAdmin;
        manageUsersLinkEl.style.display = isAdmin ? "" : "none";
    }

    await loadTickets();
});
