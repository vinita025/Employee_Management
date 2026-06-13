"use strict";

const hierarchyService = require("../services/hierarchy.service");
const asyncHandler = require("../utils/asyncHandler");
const { sendSuccess } = require("../utils/apiResponse");

// POST /api/hierarchies
const assign = asyncHandler(async (req, res) => {
    const result = await hierarchyService.assignManager(req.body);
    return sendSuccess(res, { message: "Manager assigned successfully.", data: result, statusCode: 201 });
});

// PUT /api/hierarchies/:id
const update = asyncHandler(async (req, res) => {
    const result = await hierarchyService.updateHierarchy(req.params.id, req.body);
    return sendSuccess(res, { message: "Hierarchy updated successfully.", data: result });
});

// DELETE /api/hierarchies/:id
const deactivate = asyncHandler(async (req, res) => {
    const result = await hierarchyService.deactivateHierarchy(req.params.id);
    return sendSuccess(res, { message: "Hierarchy deactivated successfully.", data: result });
});

// GET /api/hierarchies/employee/:employeeId
const getEmployeeManagers = asyncHandler(async (req, res) => {
    const result = await hierarchyService.getEmployeeManagers(req.params.employeeId);
    return sendSuccess(res, { message: "Employee hierarchy fetched successfully.", data: result });
});

// GET /api/hierarchies/manager/:managerId/team
const getManagerTeam = asyncHandler(async (req, res) => {
    const result = await hierarchyService.getManagerTeam(req.params.managerId);
    return sendSuccess(res, { message: "Manager team fetched successfully.", data: result });
});

module.exports = { assign, update, deactivate, getEmployeeManagers, getManagerTeam };
