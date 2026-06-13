"use strict";

const authService = require("../services/auth.service");
const asyncHandler = require("../utils/asyncHandler");
const { sendSuccess } = require("../utils/apiResponse");

const register = asyncHandler(async (req, res) => {
    const result = await authService.register(req.body);
    return sendSuccess(res, { message: "Registration successful.", data: result, statusCode: 201 });
});

const login = asyncHandler(async (req, res) => {
    const result = await authService.login(req.body);
    return sendSuccess(res, { message: "Login successful.", data: result });
});

const refreshToken = asyncHandler(async (req, res) => {
    const result = await authService.refreshToken(req.body.refreshToken);
    return sendSuccess(res, { message: "Token refreshed successfully.", data: result });
});

const logout = asyncHandler(async (req, res) => {
    await authService.logout(req.user.id);
    return sendSuccess(res, { message: "Logged out successfully." });
});

const getMe = asyncHandler(async (req, res) => {
    const user = await authService.getMe(req.user.id);
    return sendSuccess(res, { message: "Profile fetched successfully.", data: user });
});

module.exports = { register, login, refreshToken, logout, getMe };
