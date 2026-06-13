"use strict";

const { Router } = require("express");
const { body, query } = require("express-validator");
const ctrl = require("../controllers/task.controller");
const authenticate = require("../middlewares/authenticate");
const authorize = require("../middlewares/authorize");
const validate = require("../middlewares/validate");

const router = Router();

router.use(authenticate);

// GET /api/tasks?status=&priority=&projectId=&search=&dueDate=&page=&limit=
router.get(
    "/",
    [
        query("page").optional().isInt({ min: 1 }),
        query("limit").optional().isInt({ min: 1, max: 100 }),
        query("status").optional().isIn(["todo", "in_progress", "in_review", "completed", "blocked"]),
        query("priority").optional().isIn(["low", "medium", "high", "critical"]),
        query("projectId").optional().isUUID(),
        query("dueDate").optional().isISO8601(),
    ],
    validate,
    ctrl.index
);

// GET /api/tasks/employee/:employeeId  — must come BEFORE /:id
router.get("/employee/:employeeId", ctrl.getEmployeeTasks);

// GET /api/tasks/manager/:managerId   — must come BEFORE /:id
router.get("/manager/:managerId", ctrl.getManagerTasks);

// GET /api/tasks/:id
router.get("/:id", ctrl.show);

// POST /api/tasks  (admin + manager only)
router.post(
    "/",
    authorize("admin", "manager"),
    [
        body("title").trim().notEmpty().withMessage("Title is required").isLength({ min: 2, max: 255 }),
        body("description").optional().trim(),
        body("priority").optional().isIn(["low", "medium", "high", "critical"]),
        body("dueDate").optional().isISO8601().withMessage("dueDate must be a valid date (YYYY-MM-DD)"),
        body("projectId").isUUID().withMessage("projectId must be a valid UUID"),
        body("assignedTo").optional().isUUID().withMessage("assignedTo must be a valid UUID"),
    ],
    validate,
    ctrl.create
);

// PUT /api/tasks/:id  (all roles — field restrictions enforced in service)
router.put(
    "/:id",
    [
        body("title").optional().trim().isLength({ min: 2, max: 255 }),
        body("description").optional().trim(),
        body("priority").optional().isIn(["low", "medium", "high", "critical"]),
        body("dueDate").optional().isISO8601(),
        body("assignedTo").optional().isUUID(),
    ],
    validate,
    ctrl.update
);

// PATCH /api/tasks/:id/status  (all roles — ownership enforced in service)
router.patch(
    "/:id/status",
    [
        body("status")
            .notEmpty().withMessage("status is required")
            .isIn(["todo", "in_progress", "in_review", "completed", "blocked"])
            .withMessage("Invalid status value"),
    ],
    validate,
    ctrl.updateStatus
);

// DELETE /api/tasks/:id  (admin + manager only)
router.delete("/:id", authorize("admin", "manager"), ctrl.destroy);

module.exports = router;
