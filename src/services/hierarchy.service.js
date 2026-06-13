"use strict";


const { Op } = require("sequelize");
const { Employee, EmployeeHierarchy, User, sequelize } = require("../models");
const AppError = require("../utils/AppError");
const logger = require("../utils/logger");

// ─── RECURSIVE HELPER ────────────────────────────────────────────────────────


const getAllSubordinateIds = async (managerId) => {
    const [rows] = await sequelize.query(
        `WITH RECURSIVE subs AS (
       -- Base case: direct reports of this manager
       SELECT "employeeId"
       FROM   "employee_hierarchies"
       WHERE  "managerId" = :managerId AND "isActive" = true

       UNION

       -- Recursive case: reports of reports
       SELECT eh."employeeId"
       FROM   "employee_hierarchies" eh
       INNER JOIN subs s ON eh."managerId" = s."employeeId"
       WHERE  eh."isActive" = true
     )
     SELECT DISTINCT "employeeId" FROM subs`,
        { replacements: { managerId }, type: sequelize.QueryTypes.SELECT }
    );

    return rows.map((r) => r.employeeId);
};

// ─── ASSIGN MANAGER ──────────────────────────────────────────────────────────


const assignManager = async ({ employeeId, managerId, levelName }) => {
    if (employeeId === managerId) {
        throw new AppError("An employee cannot be their own manager.", 400);
    }

    const [emp, mgr] = await Promise.all([
        Employee.findByPk(employeeId),
        Employee.findByPk(managerId),
    ]);

    if (!emp) throw new AppError("Employee not found.", 404);
    if (!mgr) throw new AppError("Manager (employee) not found.", 404);

    const existing = await EmployeeHierarchy.findOne({
        where: { employeeId, levelName, isActive: true },
    });

    if (existing) {
        throw new AppError(
            `Employee already has an active manager at level "${levelName}". Deactivate it first.`,
            409
        );
    }

    const hierarchy = await EmployeeHierarchy.create({ employeeId, managerId, levelName, isActive: true });

    logger.info("Manager assigned:", { employeeId, managerId, levelName });

    return hierarchy.reload({
        include: [
            { model: Employee, as: "employee", attributes: ["id", "name", "designation"] },
            { model: Employee, as: "manager", attributes: ["id", "name", "designation"] },
        ],
    });
};

// ─── UPDATE HIERARCHY ────────────────────────────────────────────────────────


const updateHierarchy = async (id, { managerId, levelName }) => {
    const existing = await EmployeeHierarchy.findByPk(id);
    if (!existing) throw new AppError("Hierarchy record not found.", 404);
    if (!existing.isActive) throw new AppError("This hierarchy record is already inactive.", 400);

    const newManagerId = managerId || existing.managerId;
    const newLevelName = levelName || existing.levelName;

    if (newManagerId === existing.employeeId) {
        throw new AppError("An employee cannot be their own manager.", 400);
    }

    if (newManagerId !== existing.managerId) {
        const mgr = await Employee.findByPk(newManagerId);
        if (!mgr) throw new AppError("New manager (employee) not found.", 404);
    }

    await sequelize.transaction(async (t) => {
        await existing.update({ isActive: false }, { transaction: t });

        await EmployeeHierarchy.create(
            { employeeId: existing.employeeId, managerId: newManagerId, levelName: newLevelName, isActive: true },
            { transaction: t }
        );
    });

    logger.info("Hierarchy updated:", { hierarchyId: id, newManagerId, newLevelName });

    return EmployeeHierarchy.findOne({
        where: { employeeId: existing.employeeId, managerId: newManagerId, levelName: newLevelName, isActive: true },
        include: [
            { model: Employee, as: "employee", attributes: ["id", "name", "designation"] },
            { model: Employee, as: "manager", attributes: ["id", "name", "designation"] },
        ],
    });
};

// ─── DEACTIVATE ──────────────────────────────────────────────────────────────


const deactivateHierarchy = async (id) => {
    const hierarchy = await EmployeeHierarchy.findByPk(id);
    if (!hierarchy) throw new AppError("Hierarchy record not found.", 404);
    if (!hierarchy.isActive) throw new AppError("This hierarchy record is already inactive.", 400);

    await hierarchy.update({ isActive: false });
    logger.info("Hierarchy deactivated:", { hierarchyId: id });
    return hierarchy;
};

// ─── FETCH EMPLOYEE'S MANAGERS ───────────────────────────────────────────────


const getEmployeeManagers = async (employeeId) => {
    const employee = await Employee.findByPk(employeeId);
    if (!employee) throw new AppError("Employee not found.", 404);

    const hierarchies = await EmployeeHierarchy.findAll({
        where: { employeeId, isActive: true },
        include: [
            {
                model: Employee,
                as: "manager",
                attributes: ["id", "name", "designation", "department"],
                include: [{ model: User, as: "user", attributes: ["id", "email", "role"] }],
            },
        ],
        order: [["levelName", "ASC"]],
    });

    return { employee, managers: hierarchies };
};

// ─── FETCH MANAGER'S TEAM ────────────────────────────────────────────────────


const getManagerTeam = async (managerId) => {
    const manager = await Employee.findByPk(managerId);
    if (!manager) throw new AppError("Manager (employee) not found.", 404);

    const hierarchies = await EmployeeHierarchy.findAll({
        where: { managerId, isActive: true },
        include: [
            {
                model: Employee,
                as: "employee",
                attributes: ["id", "name", "designation", "department", "status"],
                include: [{ model: User, as: "user", attributes: ["id", "email", "role"] }],
            },
        ],
        order: [["levelName", "ASC"]],
    });

    return { manager, team: hierarchies };
};

module.exports = {
    assignManager,
    updateHierarchy,
    deactivateHierarchy,
    getEmployeeManagers,
    getManagerTeam,
    getAllSubordinateIds,
};
