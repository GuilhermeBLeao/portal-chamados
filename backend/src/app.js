import express from "express";
import cors from "cors";
import ticketsRouter from "./routes/tickets.routes.js";
import usersRouter from "./routes/users.routes.js";

const app = express();
const DEFAULT_DEV_ORIGIN = "http://localhost:5308";

const allowedOrigins = (process.env.CORS_ORIGIN || DEFAULT_DEV_ORIGIN)
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

const corsOptions = {
    origin(origin, callback) {
        if (!origin) return callback(null, true);
        if (allowedOrigins.includes(origin)) {
            return callback(null, true);
        }
        return callback(new Error(`Origem não permitida por CORS: ${origin}`));
    },
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
    maxAge: 86400,
};

app.use(cors(corsOptions));
app.options("*", cors(corsOptions));
app.use(express.json());

app.get("/health", (req, res) => {
    res.status(200).json({ ok: true });
});

app.use("/api/tickets", ticketsRouter);
app.use("/api/users", usersRouter);

export default app;
