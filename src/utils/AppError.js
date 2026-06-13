"use strict";

/**
 * src/utils/AppError.js
 * ──────────────────────
 * Custom error class that extends the native Error.
 *
 * WHY?
 *   By default, all errors thrown in Node.js are just generic Error objects.
 *   We need a way to distinguish between:
 *     - Operational errors  → expected, safe to expose to client (e.g. 404, 401)
 *     - Programming errors  → bugs, should never be exposed to client (e.g. null ref)
 *
 * USAGE:
 *   throw new AppError("User not found", 404);
 *   throw new AppError("Access denied", 403);
 *   throw new AppError("Email already exists", 409);
 */

class AppError extends Error {
    /**
     * @param {string} message   - Human-readable error message (sent to client)
     * @param {number} statusCode - HTTP status code (400, 401, 403, 404, 409, 500...)
     */
    constructor(message, statusCode) {
        // Call the parent Error constructor with the message
        // This sets this.message and captures the stack trace
        super(message);

        this.statusCode = statusCode;

        // "fail"  → 4xx client errors  (bad request, unauthorized, not found, etc.)
        // "error" → 5xx server errors  (internal server errors)
        this.status = `${statusCode}`.startsWith("4") ? "fail" : "error";

        // isOperational = true  → error we created intentionally (safe to send to client)
        // isOperational = false → unexpected programming bug (log it, send generic message)
        this.isOperational = true;

        // Captures a clean stack trace that excludes the AppError constructor itself
        // This makes debugging easier — stack starts from where `throw` was called
        Error.captureStackTrace(this, this.constructor);
    }
}

module.exports = AppError;
