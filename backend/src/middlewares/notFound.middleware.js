export function notFoundMiddleware(req, res) {
    res.status(404).json({
        error: "NotFound",
        message: `Rota não encontrada: ${req.method} ${req.originalUrl}`,
    });
}
