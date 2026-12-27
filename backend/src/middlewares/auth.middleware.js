import { auth } from "../config/firebase.js";

export async function authMiddleware(req, res, next) {
    const header = req.headers.authorization || "";
    const [scheme, token] = header.split(" ");

    if (scheme !== "Bearer" || !token) {
        return res.status(401).json({
            error: "Unauthorized",
            message: "Token Bearer ausente ou mal formatado",
        });
    }

    try {
        const decoded = await auth.verifyIdToken(token);
        req.user = {
            uid: decoded.uid,
            email: decoded.email || null,
            role: decoded.role || "user",
        };
        return next();
    } catch {
        return res.status(401).json({
            error: "Unauthorized",
            message: "Token inválido ou expirado.",
        });
    }
}
