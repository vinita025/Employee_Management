"use strict";

const { Router } = require("express");
const { body } = require("express-validator");
const ctrl = require("../controllers/hierarchy.controller");
const authenticate = require("../middlewares/authenticate");
const authorize = require("../middlewares/authorize");
const validate = require("../middlewares/validate");

const router = Router();

router.use(authenticate);

// POST /api/hierarchies  — assign a manager to an employee
router.post(
    "/",
    authorize("admin", "manager"),
    [
        body("employeeId").isUUID().withMessage("employeeId must be a valid UUID"),
        body("managerId").isUUID().withMessage("managerId must be a valid UUID"),
        body("levelName").trim().notEmpty().withMessage("levelName is required (e.g. Team Lead)")
            .isLength({ max: 100 }),
    ],
    validate,
    ctrl.assign
);

// GET /api/hierarchies/employee/:employeeId  — all managers of an employee
// NOTE: must be BEFORE /:id to avoid "employee" being matched as an id param
router.get("/employee/:employeeId", ctrl.getEmployeeManagers);

// GET /api/hierarchies/manager/:managerId/team  — direct reports of a manager
router.get("/manager/:managerId/team", ctrl.getManagerTeam);

// PUT /api/hierarchies/:id  — change manager or levelName
router.put(
    "/:id",
    authorize("admin", "manager"),
    [
        body("managerId").optional().isUUID().withMessage("managerId must be a valid UUID"),
        body("levelName").optional().trim().isLength({ min: 1, max: 100 }),
    ],
    validate,
    ctrl.update
);

// DELETE /api/hierarchies/:id  — deactivate (soft remove)
router.delete("/:id", authorize("admin", "manager"), ctrl.deactivate);

module.exports = router;
