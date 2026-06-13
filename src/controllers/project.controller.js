"use strict";

const projectService = require("../services/project.service");
const asyncHandler = require("../utils/asyncHandler");
const { sendSuccess, buildPagination } = require("../utils/apiResponse");

// GET /api/projects
const index = asyncHandler(async (req, res) => {
    const { page = 1, limit = 10, ...rest } = req.query;
    const result = await projectService.getAllProjects({ page, limit, ...rest });
    return sendSuccess(res, {
        message: "Projects fetched successfully.",
        data: result.rows,
        pagination: buildPagination(page, limit, result.count),
    });
});

// GET /api/projects/:id
const show = asyncHandler(async (req, res) => {
    const project = await projectService.getProjectById(req.params.id);
    return sendSuccess(res, { message: "Project fetched successfully.", data: project });
});

// POST /api/projects
const create = asyncHandler(async (req, res) => {
    const project = await projectService.createProject(req.body, req.user.employeeId);
    return sendSuccess(res, { message: "Project created successfully.", data: project, statusCode: 201 });
});

// PUT /api/projects/:id
const update = asyncHandler(async (req, res) => {
    const project = await projectService.updateProject(req.params.id, req.body);
    return sendSuccess(res, { message: "Project updated successfully.", data: project });
});

// DELETE /api/projects/:id
const destroy = asyncHandler(async (req, res) => {
    await projectService.deleteProject(req.params.id);
    return sendSuccess(res, { message: "Project deleted successfully." });
});

// POST /api/projects/:id/members
const assignMember = asyncHandler(async (req, res) => {
    const { employeeId, roleOnProject } = req.body;
    const result = await projectService.assignEmployee(
        req.params.id, employeeId, req.user.employeeId, roleOnProject
    );
    return sendSuccess(res, { message: "Employee assigned to project.", data: result, statusCode: 201 });
});

// DELETE /api/projects/:id/members/:employeeId
const removeMember = asyncHandler(async (req, res) => {
    await projectService.removeEmployee(req.params.id, req.params.employeeId);
    return sendSuccess(res, { message: "Employee removed from project." });
});

// GET /api/projects/:id/members
const getMembers = asyncHandler(async (req, res) => {
    const result = await projectService.getProjectMembers(req.params.id);
    return sendSuccess(res, { message: "Project members fetched successfully.", data: result });
});

module.exports = { index, show, create, update, destroy, assignMember, removeMember, getMembers };
