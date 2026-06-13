"use strict";

/**
 * src/utils/logger.js
 * ────────────────────
 * Winston-based structured logger.
 *
 * Outputs:
 *   - Console  : colourised simple format (dev only)
 *   - logs/app.log    : all levels in JSON format (max 5 × 5 MB)
 *   - logs/error.log  : error level only
 *
 * Usage anywhere in the app:
 *   const logger = require("../utils/logger");
 *   logger.info("Server started on port 5000");
 *   logger.error("Database connection failed", { err });
 *   logger.warn("Cache miss — falling back to DB");
 *   logger.debug("SQL query executed", { sql });
 */

const path = require("path");
const winston = require("winston");

const { combine, timestamp, errors, json, colorize, printf } = winston.format;

// Ensure log directory exists at import time
const fs = require("fs");
const logsDir = path.resolve("logs");
if (!fs.existsSync(logsDir)) fs.mkdirSync(logsDir, { recursive: true });

// ─── FORMATS ─────────────────────────────────────────────────────────────────

// File transport: machine-readable JSON
const fileFormat = combine(
    timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
    errors({ stack: true }),   // Include stack trace in error logs
    json()
);

// Console transport: human-readable with colour
const consoleFormat = combine(
    colorize({ all: true }),
    timestamp({ format: "HH:mm:ss" }),
    printf(({ level, message, timestamp, stack, ...meta }) => {
        const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : "";
        return `[${timestamp}] ${level}: ${stack || message}${metaStr}`;
    })
);

// ─── LOGGER ──────────────────────────────────────────────────────────────────

const logger = winston.createLogger({
    level: process.env.LOG_LEVEL || "info",

    transports: [
        // All levels → app.log (rotated at 5 MB, max 5 files)
        new winston.transports.File({
            filename: path.join(logsDir, "app.log"),
            format: fileFormat,
            maxsize: 5 * 1024 * 1024,   // 5 MB
            maxFiles: 5,
            tailable: true,
        }),

        // Error level only → error.log (easier to scan in production)
        new winston.transports.File({
            filename: path.join(logsDir, "error.log"),
            level: "error",
            format: fileFormat,
            maxsize: 5 * 1024 * 1024,
            maxFiles: 5,
        }),
    ],
});

// Console output in non-production environments
if (process.env.NODE_ENV !== "production") {
    logger.add(new winston.transports.Console({ format: consoleFormat }));
}

module.exports = logger;
