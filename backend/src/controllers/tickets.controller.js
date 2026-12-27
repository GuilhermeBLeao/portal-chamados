import * as ticketsService from "../services/tickets.service.js";

export async function index(req, res, next) {
    try {
        const tickets = await ticketsService.listTickets(req.user);
        res.status(200).json({ data: tickets });
    } catch (err) {
        next(err);
    }
}

export async function show(req, res, next) {
    try {
        const ticket = await ticketsService.getTicketById(
            req.params.id,
            req.user,
        );
        if (!ticket) {
            return res
                .status(404)
                .json({ error: "NotFound", message: "Chamado não encontrado" });
        }
        return res.status(200).json({ data: ticket });
    } catch (err) {
        next(err);
    }
}

export async function store(req, res, next) {
    try {
        const ticket = await ticketsService.createTicket(
            req.validatedTicket,
            req.user,
        );
        res.status(201).json({ data: ticket });
    } catch (err) {
        next(err);
    }
}

export async function update(req, res, next) {
    try {
        const ticket = await ticketsService.updateTicket(
            req.params.id,
            req.body,
        );
        if (!ticket) {
            return res
                .status(404)
                .json({ error: "NotFound", message: "Chamado não encontrado" });
        }
        return res.status(200).json({ data: ticket });
    } catch (err) {
        next(err);
    }
}

export async function destroy(req, res, next) {
    try {
        const removed = await ticketsService.deleteTicket(req.params.id);
        if (!removed) {
            return res
                .status(404)
                .json({ error: "NotFound", message: "Chamado não encontrado" });
        }
        return res.status(204).send();
    } catch (err) {
        next(err);
    }
}
