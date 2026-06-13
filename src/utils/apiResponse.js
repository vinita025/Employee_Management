"use strict";

/**
 * src/utils/apiResponse.js
 * ─────────────────────────
 * Standardises EVERY API response in the system.
 *
 * WHY STANDARD RESPONSES?
 *   - Frontend always knows exactly what shape to expect
 *   - Easier to test (assert response.body.success === true)
 *   - Consistent pagination structure across all list endpoints
 *
 * SUCCESS SHAPE:
 *   {
 *     "success": true,
 *     "message": "Employees fetched successfully",
 *     "data": { ... },          // single object or array
 *     "pagination": { ... }     // only on list endpoints
 *   }
 *
 * ERROR SHAPE (handled by errorHandler.js, shown here for reference):
 *   {
 *     "success": false,
 *     "status":  "fail",
 *     "message": "User not found"
 *   }
 */

/**
 * Send a success response.
 *
 * @param {import('express').Response} res
 * @param {object}  options
 * @param {string}  options.message      - Human-readable success message
 * @param {*}       [options.data]       - Response payload (object / array / null)
 * @param {number}  [options.statusCode] - HTTP status code (default: 200)
 * @param {object}  [options.pagination] - Pagination meta (for list endpoints)
 */
const sendSuccess = (res, { message, data = null, statusCode = 200, pagination = null }) => {
    const body = {
        success: true,
        message,
        data,
    };

    // Only attach pagination block when it is explicitly provided
    // Avoids polluting single-resource responses with a null pagination key
    if (pagination) {
        body.pagination = pagination;
    }

    return res.status(statusCode).json(body);
};

/**
 * Build a pagination metadata object from query params + total count.
 * Used in all list/search/filter endpoints.
 *
 * @param {number} page       - Current page number (1-based)
 * @param {number} limit      - Items per page
 * @param {number} totalItems - Total matching records from DB
 * @returns {{ page, limit, totalItems, totalPages, hasNextPage, hasPrevPage }}
 */
const buildPagination = (page, limit, totalItems) => {
    const totalPages = Math.ceil(totalItems / limit);
    return {
        page: Number(page),
        limit: Number(limit),
        totalItems,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
    };
};

module.exports = { sendSuccess, buildPagination };
