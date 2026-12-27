const VALID_PRIORITIES = ["baixa", "media", "alta", "critica"];
const VALID_STATUSES = ["aberto", "em_andamento", "resolvido", "fechado"];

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
    const { status, priority } = req.body || {};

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

    return next();
}
