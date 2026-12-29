import { Router } from "express";
import * as ticketsController from "../controllers/tickets.controller.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { requireRole } from "../middlewares/rbac.middleware.js";
import {
    validateCreateTicket,
    validateUpdateTicket,
} from "../middlewares/validateTicket.js";

const router = Router();

router.use(authMiddleware);

router.get("/", ticketsController.index);
router.get("/:id", ticketsController.show);
router.post("/", validateCreateTicket, ticketsController.store);
router.patch("/:id", validateUpdateTicket, ticketsController.update);
router.post("/:id/interactions", ticketsController.addInteraction);
router.delete("/:id", requireRole("admin"), ticketsController.destroy);

export default router;
