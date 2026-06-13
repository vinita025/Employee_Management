"use strict";


require("dotenv").config();

const http = require("http");
const { Server: SocketIOServer } = require("socket.io");

const app = require("./app");
const logger = require("./utils/logger");
const { sequelize } = require("./models");
const { getRedisClient } = require("./config/redis");
const { initSocket } = require("./sockets/socketHandler");

const PORT = parseInt(process.env.PORT) || 5000;

// ─── CREATE HTTP SERVER ───────────────────────────────────────────────────────
const server = http.createServer(app);

// ─── ATTACH SOCKET.IO ────────────────────────────────────────────────────────
const io = new SocketIOServer(server, {
    cors: {
        origin: process.env.SOCKET_CORS_ORIGIN || "*",
        methods: ["GET", "POST"],
    },
    // Ping timeout/interval for connection health checks
    pingTimeout: 60000,
    pingInterval: 25000,
});

// Register all Socket.IO event handlers
initSocket(io);

// ─── STARTUP ─────────────────────────────────────────────────────────────────

const startServer = async () => {
    try {
        // 1. Verify DB connection (does NOT run migrations or sync)
        await sequelize.authenticate();
        logger.info("PostgreSQL connected successfully");

        // 2. Warm up Redis connection
        const redis = getRedisClient();
        await redis.connect();   // lazyConnect: true means we explicitly connect here
        logger.info("Redis connected successfully");

        // 3. Start HTTP server
        server.listen(PORT, () => {
            logger.info(`Server running on port ${PORT} [${process.env.NODE_ENV}]`);
            logger.info(`Health check: http://localhost:${PORT}/health`);
        });

    } catch (err) {
        logger.error("Failed to start server:", { message: err.message, stack: err.stack });
        process.exit(1);
    }
};

startServer();

// ─── GRACEFUL SHUTDOWN ───────────────────────────────────────────────────────


const shutdown = async (signal) => {
    logger.info(`Received ${signal}. Shutting down gracefully...`);

    server.close(async () => {
        try {
            await sequelize.close();
            logger.info("PostgreSQL connection closed");

            const redis = getRedisClient();
            await redis.quit();
            logger.info("Redis connection closed");

            logger.info("Graceful shutdown complete");
            process.exit(0);
        } catch (err) {
            logger.error("Error during shutdown:", err);
            process.exit(1);
        }
    });

    // Force exit if graceful shutdown takes too long (10 seconds)
    setTimeout(() => {
        logger.error("Graceful shutdown timed out. Forcing exit.");
        process.exit(1);
    }, 10000);
};

process.on("SIGTERM", () => shutdown("SIGTERM"));  
process.on("SIGINT", () => shutdown("SIGINT"));   

// Catch unhandled promise rejections — log and exit (prevents silent failures)
process.on("unhandledRejection", (reason) => {
    logger.error("Unhandled Promise Rejection:", { reason });
    process.exit(1);
});

// Catch uncaught synchronous exceptions
process.on("uncaughtException", (err) => {
    logger.error("Uncaught Exception:", { message: err.message, stack: err.stack });
    process.exit(1);
});

module.exports = server;   
