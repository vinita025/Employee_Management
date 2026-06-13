"use strict";

const { User, Employee } = require("../models");
const { verifyAccessToken } = require("../utils/jwtHelper");
const AppError = require("../utils/AppError");
const asyncHandler = require("../utils/asyncHandler");


const authenticate = asyncHandler(async (req, res, next) => {

    // ── STEP 1: Extract the token from the Authorization header ───────────────
    const authHeader = req.headers["authorization"] || req.headers["Authorization"];

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        throw new AppError("No token provided. Please login to access this resource.", 401);
    }

    const token = authHeader.split(" ")[1];

    if (!token) {
        throw new AppError("Malformed authorization header. Format: Bearer <token>", 401);
    }

    // ── STEP 2: Verify token signature and expiry ──────────────────────────────
    const decoded = verifyAccessToken(token);


    // ── STEP 3: Load the User from DB ─────────────────────────────────────────
    const user = await User.findOne({
        where: { id: decoded.userId, deletedAt: null },
        // Exclude sensitive fields from the loaded record
        attributes: { exclude: ["password", "refreshToken"] },
        include: [
            {
                model: Employee,
                as: "employee",
                required: false,
                attributes: {
                    exclude: ["createdAt", "updatedAt", "deletedAt"],
                },
            },
        ],
    });

    // Token was valid but user record no longer exists
    if (!user) {
        throw new AppError("The user belonging to this token no longer exists.", 401);
    }

    // Account has been deactivated by an admin
    if (!user.isActive) {
        throw new AppError("Your account has been deactivated. Contact your administrator.", 403);
    }

    // ── STEP 4: Attach user context to req ────────────────────────────────────
    req.user = {
        id: user.id,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        employeeId: user.employee ? user.employee.id : null,
        employee: user.employee || null,
    };

    next();
});

module.exports = authenticate;
