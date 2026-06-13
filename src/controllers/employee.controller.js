"use strict";

const employeeService = require("../services/employee.service");
const asyncHandler = require("../utils/asyncHandler");
const { sendSuccess, buildPagination } = require("../utils/apiResponse");

// GET /api/employees
const index = asyncHandler(async (req, res) => {
    const { page = 1, limit = 10, ...rest } = req.query;
    const result = await employeeService.getAllEmployees({ page, limit, ...rest });
    return sendSuccess(res, {
        message: "Employees fetched successfully.",
        data: result.rows,
        pagination: buildPagination(page, limit, result.count),
    });
});

// GET /api/employees/:id
const show = asyncHandler(async (req, res) => {
    const employee = await employeeService.getEmployeeById(req.params.id);
    return sendSuccess(res, { message: "Employee fetched successfully.", data: employee });
});

// POST /api/employees
const create = asyncHandler(async (req, res) => {
    const employee = await employeeService.createEmployee(req.body);
    return sendSuccess(res, { message: "Employee created successfully.", data: employee, statusCode: 201 });
});

// PUT /api/employees/:id
const update = asyncHandler(async (req, res) => {
    const employee = await employeeService.updateEmployee(req.params.id, req.body, req.user);
    return sendSuccess(res, { message: "Employee updated successfully.", data: employee });
});

// DELETE /api/employees/:id
const destroy = asyncHandler(async (req, res) => {
    await employeeService.deleteEmployee(req.params.id);
    return sendSuccess(res, { message: "Employee deleted successfully." });
});

module.exports = { index, show, create, update, destroy };
