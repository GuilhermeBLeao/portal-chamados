import * as usersService from "../services/users.service.js";

export async function index(req, res, next) {
    try {
        const users = await usersService.listUsers();
        return res.status(200).json({ data: users });
    } catch (err) {
        return next(err);
    }
}

export async function store(req, res, next) {
    try {
        const created = await usersService.createUser(req.body || {});
        return res.status(201).json({ data: created });
    } catch (err) {
        return next(err);
    }
}

export async function update(req, res, next) {
    try {
        const updated = await usersService.updateUser(
            req.params.uid,
            req.body || {},
        );
        return res.status(200).json({ data: updated });
    } catch (err) {
        return next(err);
    }
}
