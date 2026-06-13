"use strict";


const Redis = require("ioredis");
const logger = require("../utils/logger");

let redisClient = null;


const getRedisClient = () => {
    if (redisClient) return redisClient;

    redisClient = new Redis({
        host: process.env.REDIS_HOST || "127.0.0.1",
        port: parseInt(process.env.REDIS_PORT) || 6379,
        // Only pass password if it is actually set (empty string breaks ioredis)
        password: process.env.REDIS_PASSWORD || undefined,
        db: parseInt(process.env.REDIS_DB) || 0,

        // Reconnection strategy: wait min(attempt * 50ms, 30s) before retrying
        retryStrategy: (times) => Math.min(times * 50, 30000),

        // Connect on first command (not at require-time)
        lazyConnect: true,

        // Give up after 30s of waiting for a command to complete
        commandTimeout: 30000,
    });

    redisClient.on("connect", () => {
        logger.info("Redis connected successfully");
    });

    redisClient.on("ready", () => {
        logger.info("Redis client ready to accept commands");
    });

    redisClient.on("error", (err) => {
        // Log but do NOT crash — app should degrade gracefully without cache
        logger.error("Redis error:", { message: err.message });
    });

    redisClient.on("close", () => {
        logger.warn("Redis connection closed");
    });

    redisClient.on("reconnecting", (delay) => {
        logger.info(`Redis reconnecting in ${delay}ms`);
    });

    return redisClient;
};

module.exports = { getRedisClient };
