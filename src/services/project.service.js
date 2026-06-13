"use strict";


const { Op } = require("sequelize");
const { Employee, Project, EmployeeProject, User, sequelize } = require("../models");
const AppError = require("../utils/AppError");
const logger = require("../utils/logger");
const {
    cacheGet, cacheSet, cacheDel, cacheDelByPattern, CACHE_KEYS,
} = require("../utils/cacheHelper");

// ─── HELPERS ─────────────────────────────────────────────────────────────────

const _listKey = (q) => {
    const { page = 1, limit = 10, search = "", status = "", sort = "createdAt", order = "DESC" } = q;
    return `${CACHE_KEYS.PROJECT_LIST}${page}:${limit}:${search}:${status}:${sort}:${order}`;
};

const _creatorInclude = {
    model: Employee,
    as: "creator",
    attributes: ["id", "name", "designation"],
};

// ─── GET ALL ─────────────────────────────────────────────────────────────────

const getAllProjects = async (query) => {
    const cacheKey = _listKey(query);
    const cached = await cacheGet(cacheKey);
    if (cached) return { ...cached, fromCache: true };

    const { page = 1, limit = 10, search, status, sort = "createdAt", order = "DESC" } = query;

    const safePage = Math.max(1, parseInt(page));
    const safeLimit = Math.min(100, Math.max(1, parseInt(limit)));
    const offset = (safePage - 1) * safeLimit;

    const ALLOWED_SORT = ["name", "status", "startDate", "endDate", "createdAt"];
    const safeSort = ALLOWED_SORT.includes(sort) ? sort : "createdAt";
    const safeOrder = order.toUpperCase() === "ASC" ? "ASC" : "DESC";

    const where = {};
    if (search) where.name = { [Op.iLike]: `%${search}%` };
    if (status) where.status = status;

    const { count, rows } = await Project.findAndCountAll({
        where,
        include: [_creatorInclude],
        order: [[safeSort, safeOrder]],
        limit: safeLimit,
        offset,
        distinct: true,
    });

    const result = { count, rows };
    await cacheSet(cacheKey, result);
    return { ...result, fromCache: false };
};

// ─── GET SINGLE ──────────────────────────────────────────────────────────────

const getProjectById = async (id) => {
    const cacheKey = `${CACHE_KEYS.PROJECT_SINGLE}${id}`;
    const cached = await cacheGet(cacheKey);
    if (cached) return cached;

    const project = await Project.findOne({
        where: { id },
        include: [
            _creatorInclude,
            {
                model: Employee,
                as: "employees",
                attributes: ["id", "name", "designation"],
                through: { attributes: ["roleOnProject", "isActive", "assignedBy"] },
            },
        ],
    });

    if (!project) throw new AppError("Project not found.", 404);

    await cacheSet(cacheKey, project);
    return project;
};

// ─── CREATE ──────────────────────────────────────────────────────────────────

const createProject = async (data, createdBy) => {
    const { name, description, status = "pending", startDate, endDate } = data;

    const project = await Project.create({ name, description, status, startDate, endDate, createdBy });

    await cacheDelByPattern(`${CACHE_KEYS.PROJECT_LIST}*`);
    logger.info("Project created:", { projectId: project.id });

    return project.reload({ include: [_creatorInclude] });
};

// ─── UPDATE ──────────────────────────────────────────────────────────────────

const updateProject = async (id, data) => {
    const project = await Project.findByPk(id);
    if (!project) throw new AppError("Project not found.", 404);

    const ALLOWED = ["name", "description", "status", "startDate", "endDate"];
    const updateData = {};
    ALLOWED.forEach((f) => { if (data[f] !== undefined) updateData[f] = data[f]; });

    await project.update(updateData);

    await cacheDel(`${CACHE_KEYS.PROJECT_SINGLE}${id}`);
    await cacheDelByPattern(`${CACHE_KEYS.PROJECT_LIST}*`);

    logger.info("Project updated:", { projectId: id });
    return project.reload({ include: [_creatorInclude] });
};

// ─── DELETE (SOFT) ───────────────────────────────────────────────────────────

const deleteProject = async (id) => {
    const project = await Project.findByPk(id);
    if (!project) throw new AppError("Project not found.", 404);

    await project.destroy();

    await cacheDel(`${CACHE_KEYS.PROJECT_SINGLE}${id}`);
    await cacheDelByPattern(`${CACHE_KEYS.PROJECT_LIST}*`);

    logger.info("Project deleted (soft):", { projectId: id });
};

// ─── ASSIGN EMPLOYEE ─────────────────────────────────────────────────────────


const assignEmployee = async (projectId, employeeId, assignedBy, roleOnProject) => {
    const [project, employee] = await Promise.all([
        Project.findByPk(projectId),
        Employee.findByPk(employeeId),
    ]);

    if (!project) throw new AppError("Project not found.", 404);
    if (!employee) throw new AppError("Employee not found.", 404);

    // Check for existing ACTIVE assignment
    const existing = await EmployeeProject.findOne({
        where: { projectId, employeeId, isActive: true },
    });

    if (existing) {
        throw new AppError("This employee is already actively assigned to this project.", 409);
    }

    const assignment = await EmployeeProject.create({
        projectId, employeeId, assignedBy, roleOnProject: roleOnProject || null, isActive: true,
    });

    // Invalidate single project cache (member list changed)
    await cacheDel(`${CACHE_KEYS.PROJECT_SINGLE}${projectId}`);

    logger.info("Employee assigned to project:", { projectId, employeeId });
    return assignment;
};

// ─── REMOVE EMPLOYEE ─────────────────────────────────────────────────────────

const removeEmployee = async (projectId, employeeId) => {
    const assignment = await EmployeeProject.findOne({
        where: { projectId, employeeId, isActive: true },
    });

    if (!assignment) {
        throw new AppError("No active assignment found for this employee on this project.", 404);
    }

    await assignment.update({ isActive: false });

    await cacheDel(`${CACHE_KEYS.PROJECT_SINGLE}${projectId}`);
    logger.info("Employee removed from project:", { projectId, employeeId });
};

// ─── GET PROJECT MEMBERS ─────────────────────────────────────────────────────

const getProjectMembers = async (projectId) => {
    const project = await Project.findByPk(projectId);
    if (!project) throw new AppError("Project not found.", 404);

    const members = await EmployeeProject.findAll({
        where: { projectId, isActive: true },
        include: [
            { model: Employee, as: "employee", attributes: ["id", "name", "designation", "department"] },
        ],
    });

    return { project, members };
};

module.exports = {
    getAllProjects,
    getProjectById,
    createProject,
    updateProject,
    deleteProject,
    assignEmployee,
    removeEmployee,
    getProjectMembers,
};
