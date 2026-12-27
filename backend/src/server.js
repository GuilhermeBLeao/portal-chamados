import dotenv from "dotenv";
import app from "./app.js";
import "./config/firebase.js";

dotenv.config();

const port = Number(process.env.PORT) || 3000;

const server = app.listen(port, () => {
    console.log(`API rodando em http://localhost:${port}`);
});

function shutdown(signal) {
    console.log(`Recebido ${signal}. Encerrando servidor...`);
    server.close(() => {
        process.exit(0);
    });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
