import { Router } from "express";
import * as usersController from "../controllers/users.controller.js";
import { authMiddleware } from "../middlewares/auth.middleware.js";
import { requireRole } from "../middlewares/rbac.middleware.js";

const router = Router();
router.use(authMiddleware);
router.use(requireRole("admin"));
router.get("/", usersController.index);
router.post("/", usersController.store);
router.patch("/:uid", usersController.update);

export default router;
