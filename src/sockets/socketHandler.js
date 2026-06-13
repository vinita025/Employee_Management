"use strict";



const logger = require("../utils/logger");
const { verifyAccessToken } = require("../utils/jwtHelper");

// Holds the io instance after initSocket is called
let io = null;

const initSocket = (socketIO) => {
    io = socketIO;

    // ── HANDSHAKE AUTH MIDDLEWARE ─────────────────────────────────────────────

    io.use((socket, next) => {
        try {
            const authHeader = socket.handshake.headers?.authorization || "";
            const token =
                socket.handshake.auth?.token ||
                authHeader.replace(/^Bearer\s+/i, "");

            if (!token) {
                return next(new Error("Authentication required: no token provided"));
            }

            // Throws if expired/tampered → connection refused
            const decoded = verifyAccessToken(token);
            socket.userId = decoded.userId;     // trusted, server-verified
            socket.userRole = decoded.role;
            return next();
        } catch (err) {
            logger.warn("Socket auth failed:", { socketId: socket.id, err: err.message });
            return next(new Error("Authentication failed: invalid or expired token"));
        }
    });

    io.on("connection", (socket) => {

        socket.join(`user:${socket.userId}`);
        logger.debug(`Socket ${socket.id} authenticated → joined user:${socket.userId}`);

        socket.on("disconnect", (reason) => {
            logger.debug(`Socket disconnected: ${socket.id} (${reason})`);
            // Socket.IO auto-removes socket from all rooms on disconnect
        });

        socket.on("error", (err) => {
            logger.error("Socket error:", { socketId: socket.id, err: err.message });
        });
    });

    logger.info("Socket.IO initialised and listening for connections");
};


const emitToUser = (userId, event, data) => {
    if (!io) {
        logger.warn("emitToUser called before Socket.IO was initialised");
        return;
    }

    // Emitting to a room that has no members is a no-op (user offline) — safe
    io.to(`user:${userId}`).emit(event, data);
    logger.debug(`Emitted "${event}" to user:${userId}`);
};

const emitToUsers = (userIds, event, data) => {
    if (!userIds || userIds.length === 0) return;
    // Deduplicate to avoid double-emitting to the same user
    const unique = [...new Set(userIds)];
    unique.forEach((uid) => emitToUser(uid, event, data));
};

const getIO = () => io;

module.exports = { initSocket, emitToUser, emitToUsers, getIO };
