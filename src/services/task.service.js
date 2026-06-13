"use strict";

const { Op } = require("sequelize");
const { Employee, Task, Project, EmployeeHierarchy, User, sequelize } = require("../models");
const AppError = require("../utils/AppError");
const logger = require("../utils/logger");
const { emitToUser, emitToUsers } = require("../sockets/socketHandler");

// ─── NOTIFICATION HELPERS ────────────────────────────────────────────────────


const _notifyTaskAssigned = async (task) => {
    if (!task.assignedTo) return;

    const assignee = await Employee.findOne({
        where: { id: task.assignedTo },
        include: [{ model: User, as: "user", attributes: ["id"] }],
    });

    if (assignee && assignee.user) {
        emitToUser(assignee.user.id, "task:assigned", {
            message: `You have been assigned a new task: "${task.title}"`,
            task: { id: task.id, title: task.title, priority: task.priority, dueDate: task.dueDate, status: task.status },
        });
    }
};


const _notifyManagersOnUpdate = async (task) => {
    if (!task.assignedTo) return;

    // Get all active managers across all levels for this employee
    const hierarchies = await EmployeeHierarchy.findAll({
        where: { employeeId: task.assignedTo, isActive: true },
        include: [
            {
                model: Employee,
                as: "manager",
                include: [{ model: User, as: "user", attributes: ["id"] }],
            },
        ],
    });

    const managerUserIds = hierarchies
        .filter((h) => h.manager && h.manager.user)
        .map((h) => h.manager.user.id);

    if (managerUserIds.length > 0) {
        emitToUsers(managerUserIds, "task:updated", {
            message: `Task "${task.title}" has been updated.`,
            task: { id: task.id, title: task.title, status: task.status, priority: task.priority },
        });
    }
};

// ─── ROLE-BASED WHERE CLAUSE ─────────────────────────────────────────────────


const _buildAccessWhere = async (user) => {
    if (user.role === "admin") return {};  // Admin sees everything

    if (user.role === "employee") {
        return { assignedTo: user.employeeId };  // Only own tasks
    }

    // Manager: tasks assigned by them + tasks assigned TO their subordinates
    const hierarchies = await EmployeeHierarchy.findAll({
        where: { managerId: user.employeeId, isActive: true },
        attributes: ["employeeId"],
    });
    const subordinateIds = hierarchies.map((h) => h.employeeId);

    return {
        [Op.or]: [
            { assignedBy: user.employeeId },
            { assignedTo: { [Op.in]: subordinateIds } },
        ],
    };
};

// ─── STANDARD INCLUDES ───────────────────────────────────────────────────────

const _taskIncludes = [
    { model: Project, as: "project", attributes: ["id", "name", "status"] },
    { model: Employee, as: "assignee", attributes: ["id", "name", "designation"] },
    { model: Employee, as: "assigner", attributes: ["id", "name", "designation"] },
];

// ─── GET ALL ─────────────────────────────────────────────────────────────────


const getAllTasks = async (query, user) => {
    const {
        page = 1,
        limit = 10,
        status,
        priority,
        projectId,
        assignedTo,
        search,
        dueDate,
        sort = "createdAt",
        order = "DESC",
    } = query;

    const safePage = Math.max(1, parseInt(page));
    const safeLimit = Math.min(100, Math.max(1, parseInt(limit)));
    const offset = (safePage - 1) * safeLimit;

    const ALLOWED_SORT = ["title", "status", "priority", "dueDate", "createdAt", "updatedAt"];
    const safeSort = ALLOWED_SORT.includes(sort) ? sort : "createdAt";
    const safeOrder = order.toUpperCase() === "ASC" ? "ASC" : "DESC";

    // Start with role-scoped access restriction
    const accessWhere = await _buildAccessWhere(user);
    const where = { ...accessWhere };

    // Apply optional filters on top of access restriction
    if (status) where.status = status;
    if (priority) where.priority = priority;
    if (projectId) where.projectId = projectId;
    if (dueDate) where.dueDate = { [Op.lte]: new Date(dueDate) };

    // Admin and manager can filter by assignedTo
    if (assignedTo && user.role !== "employee") where.assignedTo = assignedTo;

    if (search) where.title = { [Op.iLike]: `%${search}%` };

    const { count, rows } = await Task.findAndCountAll({
        where,
        include: _taskIncludes,
        order: [[safeSort, safeOrder]],
        limit: safeLimit,
        offset,
        distinct: true,
    });

    return { count, rows };
};

// ─── GET SINGLE ──────────────────────────────────────────────────────────────

const getTaskById = async (id, user) => {
    const task = await Task.findOne({ where: { id }, include: _taskIncludes });
    if (!task) throw new AppError("Task not found.", 404);

    // Permission check
    if (user.role === "employee" && task.assignedTo !== user.employeeId) {
        throw new AppError("You do not have permission to view this task.", 403);
    }

    return task;
};

// ─── CREATE ──────────────────────────────────────────────────────────────────

const createTask = async (data, assignedBy) => {
    const { title, description, priority = "medium", dueDate, projectId, assignedTo } = data;

    // Validate project exists
    const project = await Project.findByPk(projectId);
    if (!project) throw new AppError("Project not found.", 404);

    // Validate assignee exists (if provided)
    if (assignedTo) {
        const emp = await Employee.findByPk(assignedTo);
        if (!emp) throw new AppError("Assigned employee not found.", 404);
    }

    const task = await Task.create({
        title, description, priority, dueDate: dueDate || null,
        projectId, assignedTo: assignedTo || null, assignedBy, status: "todo",
    });

    logger.info("Task created:", { taskId: task.id, assignedTo });

    // Real-time notification: Scenario 1
    await _notifyTaskAssigned(task);

    return task.reload({ include: _taskIncludes });
};

// ─── UPDATE ──────────────────────────────────────────────────────────────────

const updateTask = async (id, data, user) => {
    const task = await Task.findByPk(id);
    if (!task) throw new AppError("Task not found.", 404);

    // Role-based ownership check
    if (user.role === "employee") {
        if (task.assignedTo !== user.employeeId) {
            throw new AppError("You can only update your own tasks.", 403);
        }
    } else if (user.role === "manager") {
        // Manager can update tasks they assigned OR tasks assigned to their subordinates
        const hierarchies = await EmployeeHierarchy.findAll({
            where: { managerId: user.employeeId, isActive: true }, attributes: ["employeeId"],
        });
        const subordinateIds = hierarchies.map((h) => h.employeeId);
        const isOwn = task.assignedBy === user.employeeId;
        const isSub = task.assignedTo && subordinateIds.includes(task.assignedTo);

        if (!isOwn && !isSub) {
            throw new AppError("You can only update tasks you assigned or tasks of your team members.", 403);
        }
    }

    // Field restrictions by role
    let ALLOWED = [];
    if (user.role === "employee") {
        ALLOWED = ["description"];  // Employees can only update description
    } else if (user.role === "manager") {
        ALLOWED = ["title", "description", "priority", "dueDate", "assignedTo"];
    } else {
        ALLOWED = ["title", "description", "priority", "dueDate", "assignedTo", "assignedBy", "projectId"];
    }

    const updateData = {};
    ALLOWED.forEach((f) => { if (data[f] !== undefined) updateData[f] = data[f]; });

    if (Object.keys(updateData).length === 0) {
        throw new AppError("No valid fields provided for update.", 400);
    }

    await task.update(updateData);
    await task.reload({ include: _taskIncludes });

    logger.info("Task updated:", { taskId: id, updatedBy: user.employeeId });

    // Real-time notification: Scenario 2
    await _notifyManagersOnUpdate(task);

    return task;
};

// ─── UPDATE STATUS ───────────────────────────────────────────────────────────


const updateTaskStatus = async (id, status, user) => {
    const task = await Task.findByPk(id);
    if (!task) throw new AppError("Task not found.", 404);

    if (user.role === "employee" && task.assignedTo !== user.employeeId) {
        throw new AppError("You can only update the status of your own tasks.", 403);
    }

    // completedAt is auto-managed by the Task model's beforeUpdate hook
    await task.update({ status });
    await task.reload({ include: _taskIncludes });

    logger.info("Task status updated:", { taskId: id, status });

    // Real-time notification: Scenario 2
    await _notifyManagersOnUpdate(task);

    return task;
};

// ─── DELETE (SOFT) ───────────────────────────────────────────────────────────

const deleteTask = async (id, user) => {
    const task = await Task.findByPk(id);
    if (!task) throw new AppError("Task not found.", 404);

    // Only admin and the assigning manager can delete
    if (user.role === "employee") {
        throw new AppError("Employees cannot delete tasks.", 403);
    }
    if (user.role === "manager" && task.assignedBy !== user.employeeId) {
        throw new AppError("You can only delete tasks you assigned.", 403);
    }

    await task.destroy();
    logger.info("Task deleted (soft):", { taskId: id });
};

// ─── EMPLOYEE-SPECIFIC TASKS ─────────────────────────────────────────────────

const getEmployeeTasks = async (employeeId, query, user) => {
    if (user.role === "employee" && user.employeeId !== employeeId) {
        throw new AppError("You can only view your own tasks.", 403);
    }

    const { page = 1, limit = 10, status, priority } = query;
    const safePage = Math.max(1, parseInt(page));
    const safeLimit = Math.min(100, Math.max(1, parseInt(limit)));

    const where = { assignedTo: employeeId };
    if (status) where.status = status;
    if (priority) where.priority = priority;

    const { count, rows } = await Task.findAndCountAll({
        where,
        include: _taskIncludes,
        order: [["createdAt", "DESC"]],
        limit: safeLimit,
        offset: (safePage - 1) * safeLimit,
        distinct: true,
    });

    return { count, rows };
};

// ─── MANAGER-SPECIFIC TASKS ──────────────────────────────────────────────────

const getManagerTasks = async (managerId, query, user) => {
    if (user.role === "manager" && user.employeeId !== managerId) {
        throw new AppError("You can only view tasks you assigned.", 403);
    }

    const { page = 1, limit = 10, status, priority } = query;
    const safePage = Math.max(1, parseInt(page));
    const safeLimit = Math.min(100, Math.max(1, parseInt(limit)));

    const where = { assignedBy: managerId };
    if (status) where.status = status;
    if (priority) where.priority = priority;

    const { count, rows } = await Task.findAndCountAll({
        where,
        include: _taskIncludes,
        order: [["createdAt", "DESC"]],
        limit: safeLimit,
        offset: (safePage - 1) * safeLimit,
        distinct: true,
    });

    return { count, rows };
};

module.exports = {
    getAllTasks,
    getTaskById,
    createTask,
    updateTask,
    updateTaskStatus,
    deleteTask,
    getEmployeeTasks,
    getManagerTasks,
};
