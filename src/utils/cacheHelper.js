"use strict";

/**
 * src/utils/cacheHelper.js
 * ─────────────────────────
 * Thin wrapper around ioredis that:
 *   1. Silently swallows errors so cache failure never breaks the API
 *   2. Handles JSON serialisation / deserialisation automatically
 *   3. Provides pattern-based key deletion using SCAN (safe for production)
 *   4. Centralises all cache key prefixes in one place
 *
 * USAGE:
 *   const { cacheGet, cacheSet, cacheDel, cacheDelByPattern, CACHE_KEYS } = require("../utils/cacheHelper");
 *
 *   const cached = await cacheGet("emp:single:abc-123");
 *   await cacheSet("emp:single:abc-123", employeeObject, 3600);
 *   await cacheDel("emp:single:abc-123");
 *   await cacheDelByPattern("emp:list:*");   // invalidate all list pages
 */

const { getRedisClient } = require("../config/redis");
const logger = require("./logger");

const DEFAULT_TTL = parseInt(process.env.CACHE_TTL) || 3600; // 1 hour

// ─── CENTRALIZED CACHE KEY PREFIXES ──────────────────────────────────────────
// Keeping all prefixes here prevents typo bugs and makes invalidation easy.

const CACHE_KEYS = {
    EMPLOYEE_LIST: "emp:list:",       // + serialised query params hash
    EMPLOYEE_SINGLE: "emp:single:",     // + employeeId
    PROJECT_LIST: "proj:list:",      // + serialised query params hash
    PROJECT_SINGLE: "proj:single:",    // + projectId
};

// ─── CORE OPERATIONS ─────────────────────────────────────────────────────────

/**
 * Get a cached value.
 * Returns parsed JSON or null on miss / error.
 * @param {string} key
 * @returns {Promise<any|null>}
 */
const cacheGet = async (key) => {
    try {
        const client = getRedisClient();
        const raw = await client.get(key);
        if (!raw) return null;
        return JSON.parse(raw);
    } catch (err) {
        logger.warn("Cache GET failed (degrading gracefully):", { key, err: err.message });
        return null;
    }
};

/**
 * Store a value in cache with TTL.
 * Serialises value to JSON automatically.
 * @param {string} key
 * @param {any}    value
 * @param {number} [ttl=DEFAULT_TTL]  TTL in seconds
 */
const cacheSet = async (key, value, ttl = DEFAULT_TTL) => {
    try {
        const client = getRedisClient();
        // SETEX sets key with expiry atomically
        await client.setex(key, ttl, JSON.stringify(value));
    } catch (err) {
        logger.warn("Cache SET failed (degrading gracefully):", { key, err: err.message });
    }
};

/**
 * Delete a specific cache key.
 * @param {string} key
 */
const cacheDel = async (key) => {
    try {
        const client = getRedisClient();
        await client.del(key);
    } catch (err) {
        logger.warn("Cache DEL failed:", { key, err: err.message });
    }
};

/**
 * Delete all keys matching a Redis glob pattern.
 * Uses SCAN + DEL — does NOT use KEYS which can block Redis in production.
 *
 * Example: cacheDelByPattern("emp:list:*") nukes all employee list pages.
 * @param {string} pattern  Redis glob pattern (e.g. "emp:list:*")
 */
const cacheDelByPattern = async (pattern) => {
    try {
        const client = getRedisClient();
        let cursor = "0";

        do {
            // SCAN returns [nextCursor, [key1, key2, ...]]
            // COUNT 100 is a hint — Redis may return more or fewer
            const [nextCursor, keys] = await client.scan(cursor, "MATCH", pattern, "COUNT", 100);
            cursor = nextCursor;

            if (keys.length > 0) {
                // DEL accepts variadic args — delete all found keys in one round-trip
                await client.del(...keys);
                logger.debug(`Cache: deleted ${keys.length} key(s) matching "${pattern}"`);
            }
        } while (cursor !== "0");   // cursor returns to "0" when full scan is complete

    } catch (err) {
        logger.warn("Cache DEL BY PATTERN failed:", { pattern, err: err.message });
    }
};

module.exports = { cacheGet, cacheSet, cacheDel, cacheDelByPattern, CACHE_KEYS };
