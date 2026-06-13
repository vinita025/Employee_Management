"use strict";

const { Router } = require("express");
const { body, query } = require("express-validator");
const ctrl = require("../controllers/employee.controller");
const authenticate = require("../middlewares/authenticate");
const authorize = require("../middlewares/authorize");
const validate = require("../middlewares/validate");

const router = Router();

// All employee routes require authentication
router.use(authenticate);

// GET /api/employees?page=1&limit=10&search=&status=active&department=
router.get(
    "/",
    [
        query("page").optional().isInt({ min: 1 }).withMessage("page must be a positive integer"),
        query("limit").optional().isInt({ min: 1, max: 100 }).withMessage("limit must be between 1 and 100"),
        query("status").optional().isIn(["active", "inactive", "on_leave", "terminated"]),
    ],
    validate,
    ctrl.index
);

// GET /api/employees/:id
router.get("/:id", ctrl.show);

// POST /api/employees  (admin only)
router.post(
    "/",
    authorize("admin"),
    [
        body("name").trim().notEmpty().withMessage("Name is required").isLength({ min: 2, max: 150 }),
        body("email").trim().isEmail().withMessage("Valid email is required").normalizeEmail(),
        body("password").isLength({ min: 8 }).withMessage("Password must be at least 8 characters"),
        body("role").optional().isIn(["admin", "manager", "employee"]).withMessage("Invalid role"),
        body("mobileNumber").optional().isMobilePhone().withMessage("Invalid mobile number"),
        body("designation").optional().trim().isLength({ max: 100 }),
        body("department").optional().trim().isLength({ max: 100 }),
        body("joiningDate").optional().isISO8601().withMessage("joiningDate must be a valid date (YYYY-MM-DD)"),
    ],
    validate,
    ctrl.create
);

// PUT /api/employees/:id  (admin + manager + own profile)
router.put(
    "/:id",
    authorize("admin", "manager", "employee"),
    [
        body("name").optional().trim().isLength({ min: 2, max: 150 }),
        body("companyEmail").optional().trim().isEmail().normalizeEmail(),
        body("mobileNumber").optional().isMobilePhone().withMessage("Invalid mobile number"),
        body("designation").optional().trim().isLength({ max: 100 }),
        body("department").optional().trim().isLength({ max: 100 }),
        body("status").optional().isIn(["active", "inactive", "on_leave", "terminated"]),
        body("joiningDate").optional().isISO8601().withMessage("Must be a valid date (YYYY-MM-DD)"),
    ],
    validate,
    ctrl.update
);

// DELETE /api/employees/:id  (admin only)
router.delete("/:id", authorize("admin"), ctrl.destroy);

module.exports = router;
