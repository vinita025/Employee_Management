"use strict";



const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
require("dotenv").config();

const logger = require("./utils/logger");
const errorHandler = require("./middlewares/errorHandler");
const AppError = require("./utils/AppError");

// ── Route modules ─────────────────────────────────────────────────────────────
const authRoutes = require("./routes/auth.routes");
const employeeRoutes = require("./routes/employee.routes");
const hierarchyRoutes = require("./routes/hierarchy.routes");
const projectRoutes = require("./routes/project.routes");
const taskRoutes = require("./routes/task.routes");

// ─────────────────────────────────────────────────────────────────────────────
const app = express();

// ── Security headers (sets X-Frame-Options, X-XSS-Protection, etc.) ─────────
app.use(helmet());

// ── CORS ─────────────────────────────────────────────────────────────────────
app.use(
    cors({
        origin: process.env.SOCKET_CORS_ORIGIN || "*",
        credentials: true,
        methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allowedHeaders: ["Content-Type", "Authorization"],
    })
);

// ── HTTP request logging (morgan → winston) ───────────────────────────────────
app.use(
    morgan("combined", {
        stream: { write: (msg) => logger.http(msg.trim()) },
        // Skip logging in test environment
        skip: () => process.env.NODE_ENV === "test",
    })
);

// ── Body parsers ──────────────────────────────────────────────────────────────
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// ── Health-check endpoint (no auth required) ─────────────────────────────────
app.get("/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Server is running",
        env: process.env.NODE_ENV,
        time: new Date().toISOString(),
    });
});

// ── API Routes ────────────────────────────────────────────────────────────────
const API = "/api";
app.use(`${API}/auth`, authRoutes);
app.use(`${API}/employees`, employeeRoutes);
app.use(`${API}/hierarchies`, hierarchyRoutes);
app.use(`${API}/projects`, projectRoutes);
app.use(`${API}/tasks`, taskRoutes);


app.use((req, res, next) => {
    next(new AppError(`Route ${req.method} ${req.originalUrl} not found.`, 404));
});

app.use(errorHandler);

module.exports = app;
