"use strict";



const AppError = require("../utils/AppError");



// JWT token has expired
const handleTokenExpiredError = () =>
    new AppError("Your session has expired. Please login again.", 401);

// JWT signature is invalid / tampered
const handleJsonWebTokenError = () =>
    new AppError("Invalid authentication token. Please login again.", 401);

// Sequelize field-level validation failures (e.g., isEmail, notEmpty)
const handleSequelizeValidationError = (err) => {
    // Collect all field messages into one readable string
    const messages = err.errors.map((e) => `${e.path}: ${e.message}`);
    return new AppError(`Validation failed: ${messages.join(". ")}`, 422);
};

// Duplicate value in a column with a UNIQUE constraint
const handleSequelizeUniqueConstraintError = (err) => {
    const fields = err.errors.map((e) => e.path).join(", ");
    return new AppError(`Duplicate value for field(s): ${fields}. Please use a different value.`, 409);
};

// Generic Sequelize DB error (malformed query, etc.)
const handleSequelizeDatabaseError = (err) =>
    new AppError(`Database error: ${err.message}`, 400);

// FK constraint violation (e.g., referencing a non-existent id)
const handleSequelizeForeignKeyConstraintError = () =>
    new AppError("Referenced record does not exist. Check the provided IDs.", 409);

// ─── RESPONSE SENDERS ────────────────────────────────────────────────────────

// Development: include full error details for debugging
const sendDevelopmentError = (err, res) => {
    res.status(err.statusCode).json({
        success: false,
        status: err.status,
        message: err.message,
        error: err,
        stack: err.stack,
    });
};

// Production: only reveal safe information to the client
const sendProductionError = (err, res) => {
    if (err.isOperational) {
        // Operational error we created intentionally — safe to expose
        res.status(err.statusCode).json({
            success: false,
            status: err.status,
            message: err.message,
        });
    } else {
        // Programming / unknown error — do NOT leak details
        console.error("UNHANDLED ERROR:", err);  // Log full details server-side
        res.status(500).json({
            success: false,
            status: "error",
            message: "Something went wrong. Please try again later.",
        });
    }
};

// ─── MAIN ERROR HANDLER ───────────────────────────────────────────────────────
const errorHandler = (err, req, res, next) => {

    err.statusCode = err.statusCode || 500;
    err.status = err.status || "error";

    if (process.env.NODE_ENV === "development") {

        // ── DEVELOPMENT MODE ────────────────────────────────────────────────────
        sendDevelopmentError(err, res);

    } else {

        // ── PRODUCTION MODE ─────────────────────────────────────────────────────

        let error = Object.assign(Object.create(Object.getPrototypeOf(err)), err);
        error.message = err.message;

        // Map known error types to friendly AppError instances
        if (err.name === "TokenExpiredError")
            error = handleTokenExpiredError();

        else if (err.name === "JsonWebTokenError")
            error = handleJsonWebTokenError();

        else if (err.name === "SequelizeValidationError")
            error = handleSequelizeValidationError(err);

        else if (err.name === "SequelizeUniqueConstraintError")
            error = handleSequelizeUniqueConstraintError(err);

        else if (err.name === "SequelizeDatabaseError")
            error = handleSequelizeDatabaseError(err);

        else if (err.name === "SequelizeForeignKeyConstraintError")
            error = handleSequelizeForeignKeyConstraintError();

        sendProductionError(error, res);
    }
};

module.exports = errorHandler;
