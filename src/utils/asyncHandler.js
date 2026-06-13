"use strict";

/**
 * src/utils/asyncHandler.js
 * ──────────────────────────
 * A wrapper that eliminates boilerplate try/catch blocks from every
 * async route handler and middleware.
 *
 * WITHOUT asyncHandler (every controller needs this):
 *   router.get("/", async (req, res, next) => {
 *     try {
 *       const data = await someService();
 *       res.json(data);
 *     } catch (err) {
 *       next(err);   // ← must remember to do this everywhere
 *     }
 *   });
 *
 * WITH asyncHandler (clean):
 *   router.get("/", asyncHandler(async (req, res) => {
 *     const data = await someService();
 *     res.json(data);        // any thrown error is auto-forwarded to next()
 *   }));
 *
 * HOW IT WORKS:
 *   Returns a new function that calls the original async fn and
 *   attaches .catch(next) — so any rejected promise automatically
 *   reaches the global error handler middleware.
 */

const asyncHandler = (fn) => {
    return (req, res, next) => {
        // Execute the async function; if it rejects, forward error to next()
        Promise.resolve(fn(req, res, next)).catch(next);
    };
};

module.exports = asyncHandler;
