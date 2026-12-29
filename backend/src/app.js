import cors from "cors";
import express from "express";
import { errorMiddleware } from "./middlewares/error.middleware.js";
import { notFoundMiddleware } from "./middlewares/notFound.middleware.js";
import ticketsRoutes from "./routes/tickets.routes.js";
import usersRoutes from "./routes/users.routes.js";
const app = express();

const allowedOrigins = (process.env.CORS_ORIGIN || "http://localhost:5500")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
app.use(
    cors({
        origin(origin, callback) {
            if (!origin || allowedOrigins.includes(origin)) {
                return callback(null, true);
            }
            return callback(new Error("Origem não permitida pelo CORS"));
        },
        credentials: true,
    }),
);
app.use(express.json({ limit: "1mb" }));
app.get("/health", (_req, res) => {
    res.status(200).json({ status: "ok", service: "portal-chamados-api" });
});
app.use("/api/tickets", ticketsRoutes);
app.use("/api/users", usersRoutes);
app.use(notFoundMiddleware);
app.use(errorMiddleware);

export default app;
