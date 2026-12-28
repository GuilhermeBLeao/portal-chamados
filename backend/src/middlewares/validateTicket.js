const VALID_PRIORITIES = ["baixa", "media", "alta", "critica"];
const VALID_STATUSES = ["aberto", "em_andamento", "resolvido", "cancelado"];

export function validateCreateTicket(req, res, next) {
    const { title, description, priority = "media" } = req.body || {};

    if (typeof title !== "string" || title.trim().length < 3) {
        return res.status(400).json({
            error: "BadRequest",
            message: "Título deve ter pelo menos 3 caracteres",
        });
    }

    if (typeof description !== "string" || description.trim().length < 5) {
        return res.status(400).json({
            error: "BadRequest",
            message: "Descrição deve ter pelo menos 5 caracteres",
        });
    }

    if (!VALID_PRIORITIES.includes(priority)) {
        return res.status(400).json({
            error: "BadRequest",
            message: `Prioridade inválida. Use: ${VALID_PRIORITIES.join(", ")}`,
        });
    }

    req.validatedTicket = {
        title: title.trim(),
        description: description.trim(),
        priority,
    };

    return next();
}

export function validateUpdateTicket(req, res, next) {
    const {
        title,
        description,
        status,
        priority,
        resolution,
        cancelReason,
        interactions,
    } = req.body || {};

    if (
        title !== undefined &&
        (typeof title !== "string" || title.trim().length < 3)
    ) {
        return res.status(400).json({
            error: "BadRequest",
            message: "Título deve ter pelo menos 3 caracteres",
        });
    }

    if (
        description !== undefined &&
        (typeof description !== "string" || description.trim().length < 5)
    ) {
        return res.status(400).json({
            error: "BadRequest",
            message: "Descrição deve ter pelo menos 5 caracteres",
        });
    }

    if (status !== undefined && !VALID_STATUSES.includes(status)) {
        return res.status(400).json({
            error: "BadRequest",
            message: `Status inválido. Use: ${VALID_STATUSES.join(", ")}`,
        });
    }

    if (priority !== undefined && !VALID_PRIORITIES.includes(priority)) {
        return res.status(400).json({
            error: "BadRequest",
            message: `Prioridade inválida. Use: ${VALID_PRIORITIES.join(", ")}`,
        });
    }

    if (
        status === "resolvido" &&
        (typeof resolution !== "string" || resolution.trim().length === 0)
    ) {
        return res.status(400).json({
            error: "BadRequest",
            message: "Informe a solução para marcar o chamado como resolvido.",
        });
    }

    if (
        status === "cancelado" &&
        (typeof cancelReason !== "string" || cancelReason.trim().length === 0)
    ) {
        return res.status(400).json({
            error: "BadRequest",
            message: "Informe o motivo do cancelamento.",
        });
    }

    if (interactions !== undefined && !Array.isArray(interactions)) {
        return res.status(400).json({
            error: "BadRequest",
            message: "Interações devem ser enviadas como lista.",
        });
    }

    return next();
}
