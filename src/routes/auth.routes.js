"use strict";

const { Router } = require("express");
const { body } = require("express-validator");
const ctrl = require("../controllers/auth.controller");
const authenticate = require("../middlewares/authenticate");
const authorize = require("../middlewares/authorize");
const validate = require("../middlewares/validate");

const router = Router();

// POST /api/auth/register  (admin only — creates new user+employee)
router.post(
    "/register",
    authenticate,
    authorize("admin"),
    [
        body("name").trim().notEmpty().withMessage("Name is required").isLength({ min: 2, max: 150 }),
        body("email").trim().isEmail().withMessage("Valid email is required").normalizeEmail(),
        body("password").isLength({ min: 8 }).withMessage("Password must be at least 8 characters"),
        body("role").optional().isIn(["admin", "manager", "employee"]).withMessage("Invalid role"),
        body("mobileNumber").optional().isMobilePhone().withMessage("Invalid mobile number format"),
        body("designation").optional().trim().isLength({ max: 100 }),
        body("department").optional().trim().isLength({ max: 100 }),
    ],
    validate,
    ctrl.register
);

// POST /api/auth/login
router.post(
    "/login",
    [
        body("email").trim().isEmail().withMessage("Valid email is required").normalizeEmail(),
        body("password").notEmpty().withMessage("Password is required"),
    ],
    validate,
    ctrl.login
);

// POST /api/auth/refresh-token
router.post(
    "/refresh-token",
    [body("refreshToken").notEmpty().withMessage("Refresh token is required")],
    validate,
    ctrl.refreshToken
);

// POST /api/auth/logout
router.post("/logout", authenticate, ctrl.logout);

// GET /api/auth/me
router.get("/me", authenticate, ctrl.getMe);

module.exports = router;
