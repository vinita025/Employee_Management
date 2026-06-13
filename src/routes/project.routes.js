"use strict";

const { Router } = require("express");
const { body, query } = require("express-validator");
const ctrl = require("../controllers/project.controller");
const authenticate = require("../middlewares/authenticate");
const authorize = require("../middlewares/authorize");
const validate = require("../middlewares/validate");

const router = Router();

router.use(authenticate);

// GET /api/projects
router.get(
    "/",
    [
        query("page").optional().isInt({ min: 1 }),
        query("limit").optional().isInt({ min: 1, max: 100 }),
        query("status").optional().isIn(["pending", "active", "on_hold", "completed", "cancelled"]),
    ],
    validate,
    ctrl.index
);

// GET /api/projects/:id
router.get("/:id", ctrl.show);

// POST /api/projects  (admin + manager)
router.post(
    "/",
    authorize("admin", "manager"),
    [
        body("name").trim().notEmpty().withMessage("Project name is required").isLength({ min: 2, max: 200 }),
        body("description").optional().trim(),
        body("status").optional().isIn(["pending", "active", "on_hold", "completed", "cancelled"]),
        body("startDate").optional().isISO8601().withMessage("startDate must be a valid date"),
        body("endDate").optional().isISO8601().withMessage("endDate must be a valid date"),
    ],
    validate,
    ctrl.create
);

// PUT /api/projects/:id  (admin + manager)
router.put(
    "/:id",
    authorize("admin", "manager"),
    [
        body("name").optional().trim().isLength({ min: 2, max: 200 }),
        body("description").optional().trim(),
        body("status").optional().isIn(["pending", "active", "on_hold", "completed", "cancelled"]),
        body("startDate").optional().isISO8601(),
        body("endDate").optional().isISO8601(),
    ],
    validate,
    ctrl.update
);

// DELETE /api/projects/:id  (admin only)
router.delete("/:id", authorize("admin"), ctrl.destroy);

// GET /api/projects/:id/members
router.get("/:id/members", ctrl.getMembers);

// POST /api/projects/:id/members  (admin + manager)
router.post(
    "/:id/members",
    authorize("admin", "manager"),
    [
        body("employeeId").isUUID().withMessage("employeeId must be a valid UUID"),
        body("roleOnProject").optional().trim().isLength({ max: 100 }),
    ],
    validate,
    ctrl.assignMember
);

// DELETE /api/projects/:id/members/:employeeId  (admin + manager)
router.delete("/:id/members/:employeeId", authorize("admin", "manager"), ctrl.removeMember);

module.exports = router;
