export function errorMiddleware(err, _req, res, _next) {
    const status =
        err.statusCode ||
        err.status ||
        (err.message?.includes("CORS") ? 403 : 500);
    const message = status >= 500 ? "Erro interno do servidor" : err.message;

    if (process.env.NODE_ENV !== "production" && status >= 500) {
        console.error(err);
    }

    res.status(status).json({
        error:
            err.code || (status === 403 ? "Forbidden" : "InternalServerError"),
        message,
    });
}
