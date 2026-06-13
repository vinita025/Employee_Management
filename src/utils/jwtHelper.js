"use strict";

/**
 * src/utils/jwtHelper.js
 * ──────────────────────
 * Centralises all JWT operations in one place.
 *
 * TWO-TOKEN STRATEGY (why two tokens?):
 *
 *   Access Token  (short-lived: 15m default)
 *     - Sent in every API request header: Authorization: Bearer <token>
 *     - Contains: userId, role, employeeId
 *     - Short TTL limits damage if stolen (not server-revocable, so keep it short)
 *
 *   Refresh Token (long-lived: 30d default)
 *     - Used ONLY on POST /auth/refresh-token
 *     - Stored in DB (users.refreshToken) — can be revoked server-side
 *     - Different secret from access token — compromise of one does not
 *       compromise the other
 *
 * EXPORTED FUNCTIONS:
 *   signAccessToken(payload)          → signed JWT string
 *   signRefreshToken(payload)         → signed JWT string
 *   verifyAccessToken(token)          → decoded payload OR throws AppError
 *   verifyRefreshToken(token)         → decoded payload OR throws AppError
 */

const jwt = require("jsonwebtoken");
const AppError = require("./AppError");

// ─── TOKEN CONFIGURATION ──────────────────────────────────────────────────────
// Read secrets from .env — never hard-code secrets in source files
const ACCESS_SECRET = process.env.JWT_SECRET;
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET;
const ACCESS_EXPIRY = process.env.JWT_EXPIRES_IN || "15m";
const REFRESH_EXPIRY = process.env.JWT_REFRESH_EXPIRES_IN || "30d";

// ─── SIGN ─────────────────────────────────────────────────────────────────────

/**
 * Generate an ACCESS token.
 * @param {{ userId: string, role: string, employeeId: string|null }} payload
 * @returns {string} signed JWT
 */
const signAccessToken = (payload) => {
    if (!ACCESS_SECRET) {
        throw new AppError("JWT_SECRET is not configured in environment", 500);
    }
    return jwt.sign(payload, ACCESS_SECRET, { expiresIn: ACCESS_EXPIRY });
};

/**
 * Generate a REFRESH token.
 * Payload is intentionally minimal — only userId needed.
 * @param {{ userId: string }} payload
 * @returns {string} signed JWT
 */
const signRefreshToken = (payload) => {
    if (!REFRESH_SECRET) {
        throw new AppError("JWT_REFRESH_SECRET is not configured in environment", 500);
    }
    return jwt.sign(payload, REFRESH_SECRET, { expiresIn: REFRESH_EXPIRY });
};

// ─── VERIFY ───────────────────────────────────────────────────────────────────

/**
 * Verify and decode an ACCESS token.
 * Throws AppError instead of the raw jwt error so the error handler can
 * respond with the correct HTTP status code automatically.
 *
 * @param {string} token
 * @returns {object} decoded payload
 * @throws {AppError} 401 if expired | 401 if invalid
 */
const verifyAccessToken = (token) => {
    try {
        return jwt.verify(token, ACCESS_SECRET);
    } catch (err) {
        if (err.name === "TokenExpiredError") {
            // Separate message for expired vs tampered — client can decide to refresh
            throw new AppError("Access token has expired. Please refresh your session.", 401);
        }
        // JsonWebTokenError, NotBeforeError, or anything else
        throw new AppError("Invalid access token. Please login again.", 401);
    }
};

/**
 * Verify and decode a REFRESH token.
 * @param {string} token
 * @returns {object} decoded payload
 * @throws {AppError} 401 if expired | 401 if invalid
 */
const verifyRefreshToken = (token) => {
    try {
        return jwt.verify(token, REFRESH_SECRET);
    } catch (err) {
        if (err.name === "TokenExpiredError") {
            throw new AppError("Refresh token has expired. Please login again.", 401);
        }
        throw new AppError("Invalid refresh token. Please login again.", 401);
    }
};

module.exports = {
    signAccessToken,
    signRefreshToken,
    verifyAccessToken,
    verifyRefreshToken,
};
