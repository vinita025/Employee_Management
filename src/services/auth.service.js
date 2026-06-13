"use strict";


const { User, Employee, sequelize } = require("../models");
const {
    signAccessToken,
    signRefreshToken,
    verifyRefreshToken,
} = require("../utils/jwtHelper");
const AppError = require("../utils/AppError");
const logger = require("../utils/logger");

// ─── HELPERS ─────────────────────────────────────────────────────────────────

const _issueTokens = async (user, employee) => {
    const payload = {
        userId: user.id,
        role: user.role,
        employeeId: employee ? employee.id : null,
    };

    const accessToken = signAccessToken(payload);
    const refreshToken = signRefreshToken({ userId: user.id });


    await user.update({ refreshToken });

    return { accessToken, refreshToken };
};

// ─── REGISTER ────────────────────────────────────────────────────────────────

const register = async ({ name, email, password, role = "employee", mobileNumber, designation, department }) => {
   
    const [existingUser, existingEmployee] = await Promise.all([
        User.findOne({ where: { email } }),
        Employee.findOne({ where: { companyEmail: email } }),
    ]);

    if (existingUser || existingEmployee) {
        throw new AppError("An account with this email already exists.", 409);
    }

   
    const { user, employee } = await sequelize.transaction(async (t) => {
        const user = await User.create({ email, password, role }, { transaction: t });

        const employee = await Employee.create(
            {
                userId: user.id,
                name,
                companyEmail: email,
                mobileNumber: mobileNumber || null,
                designation: designation || null,
                department: department || null,
                status: "active",
            },
            { transaction: t }
        );

        return { user, employee };
    });

    logger.info("New user registered:", { userId: user.id, role });

    const { accessToken, refreshToken } = await _issueTokens(user, employee);

    return {
        accessToken,
        refreshToken,
        user: user.toSafeJSON(),
        employee,
    };
};

// ─── LOGIN ───────────────────────────────────────────────────────────────────

const login = async ({ email, password }) => {
    
    const user = await User.findOne({
        where: { email },
        include: [{ model: Employee, as: "employee", required: false }],
    });

  
    if (!user || !(await user.comparePassword(password))) {
        throw new AppError("Invalid email or password.", 401);
    }

    if (!user.isActive) {
        throw new AppError("Your account has been deactivated. Contact your administrator.", 403);
    }

    logger.info("User logged in:", { userId: user.id });

    const { accessToken, refreshToken } = await _issueTokens(user, user.employee);

    return {
        accessToken,
        refreshToken,
        user: user.toSafeJSON(),
        employee: user.employee || null,
    };
};

// ─── REFRESH TOKEN ────────────────────────────────────────────────────────────


const refreshToken = async (token) => {
    const decoded = verifyRefreshToken(token);

    const user = await User.findOne({
        where: { id: decoded.userId },
        include: [{ model: Employee, as: "employee", required: false }],
    });

    if (!user) throw new AppError("User not found.", 401);
    if (!user.isActive) throw new AppError("Account is deactivated.", 403);

    if (user.refreshToken !== token) {
        throw new AppError("Invalid refresh token. Please login again.", 401);
    }

    const accessToken = signAccessToken({
        userId: user.id,
        role: user.role,
        employeeId: user.employee ? user.employee.id : null,
    });

    return { accessToken };
};

// ─── LOGOUT ──────────────────────────────────────────────────────────────────

const logout = async (userId) => {
    await User.update({ refreshToken: null }, { where: { id: userId } });
    logger.info("User logged out:", { userId });
};

// ─── GET ME ──────────────────────────────────────────────────────────────────

const getMe = async (userId) => {
    const user = await User.findOne({
        where: { id: userId },
        attributes: { exclude: ["password", "refreshToken"] },
        include: [{ model: Employee, as: "employee", required: false }],
    });

    if (!user) throw new AppError("User not found.", 404);
    return user;
};

module.exports = { register, login, refreshToken, logout, getMe };
