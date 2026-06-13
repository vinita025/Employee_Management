"use strict";

const taskService = require("../services/task.service");
const asyncHandler = require("../utils/asyncHandler");
const { sendSuccess, buildPagination } = require("../utils/apiResponse");

// GET /api/tasks
const index = asyncHandler(async (req, res) => {
    const { page = 1, limit = 10, ...rest } = req.query;
    const result = await taskService.getAllTasks({ page, limit, ...rest }, req.user);
    return sendSuccess(res, {
        message: "Tasks fetched successfully.",
        data: result.rows,
        pagination: buildPagination(page, limit, result.count),
    });
});

// GET /api/tasks/:id
const show = asyncHandler(async (req, res) => {
    const task = await taskService.getTaskById(req.params.id, req.user);
    return sendSuccess(res, { message: "Task fetched successfully.", data: task });
});

// POST /api/tasks
const create = asyncHandler(async (req, res) => {
    const task = await taskService.createTask(req.body, req.user.employeeId);
    return sendSuccess(res, { message: "Task created successfully.", data: task, statusCode: 201 });
});

// PUT /api/tasks/:id
const update = asyncHandler(async (req, res) => {
    const task = await taskService.updateTask(req.params.id, req.body, req.user);
    return sendSuccess(res, { message: "Task updated successfully.", data: task });
});

// PATCH /api/tasks/:id/status
const updateStatus = asyncHandler(async (req, res) => {
    const task = await taskService.updateTaskStatus(req.params.id, req.body.status, req.user);
    return sendSuccess(res, { message: "Task status updated successfully.", data: task });
});

// DELETE /api/tasks/:id
const destroy = asyncHandler(async (req, res) => {
    await taskService.deleteTask(req.params.id, req.user);
    return sendSuccess(res, { message: "Task deleted successfully." });
});

// GET /api/tasks/employee/:employeeId
const getEmployeeTasks = asyncHandler(async (req, res) => {
    const { page = 1, limit = 10, ...rest } = req.query;
    const result = await taskService.getEmployeeTasks(req.params.employeeId, { page, limit, ...rest }, req.user);
    return sendSuccess(res, {
        message: "Employee tasks fetched successfully.",
        data: result.rows,
        pagination: buildPagination(page, limit, result.count),
    });
});

// GET /api/tasks/manager/:managerId
const getManagerTasks = asyncHandler(async (req, res) => {
    const { page = 1, limit = 10, ...rest } = req.query;
    const result = await taskService.getManagerTasks(req.params.managerId, { page, limit, ...rest }, req.user);
    return sendSuccess(res, {
        message: "Manager tasks fetched successfully.",
        data: result.rows,
        pagination: buildPagination(page, limit, result.count),
    });
});

module.exports = { index, show, create, update, updateStatus, destroy, getEmployeeTasks, getManagerTasks };
