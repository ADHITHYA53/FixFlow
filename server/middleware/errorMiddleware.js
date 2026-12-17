/**
 * Catch-all middleware for unmatched API routes.
 * Preserves the JSON 404 response format and forwards to the error handler.
 */
const notFound = (req, res, next) => {
  const error = new Error(`API route not found: ${req.originalUrl}`);
  res.status(404);
  next(error);
};

/**
 * Centralized Express 5 error-handling middleware.
 * Normalizes Mongoose, JSON parsing, and application errors into consistent JSON responses.
 */
const errorHandler = (err, req, res, _next) => {
  let statusCode =
    err.statusCode || (res.statusCode && res.statusCode !== 200 ? res.statusCode : 500);
  let message = err.message || "Internal server error";

  if (err.name === "CastError") {
    statusCode = 400;
    message = `Invalid ${err.path || "resource"} ID format`;
  } else if (err.name === "ValidationError") {
    statusCode = 400;
    message = Object.values(err.errors)
      .map((item) => item.message)
      .join(", ");
  } else if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyPattern || {})[0] || "field";
    message = `A record with this ${field} already exists`;
  } else if (err.type === "entity.parse.failed") {
    statusCode = 400;
    message = "Invalid JSON payload in request body";
  }

  res.status(statusCode).json({
    success: false,
    ...(err.code && typeof err.code === "string" ? { code: err.code } : {}),
    message,
    ...(process.env.NODE_ENV === "development" ? { stack: err.stack } : {}),
  });
};

module.exports = { notFound, errorHandler };
