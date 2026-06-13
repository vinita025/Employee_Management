"use strict";


const { Op } = require("sequelize");
const { User, Employee, sequelize } = require("../models");
const AppError = require("../utils/AppError");
const logger = require("../utils/logger");
const {
    cacheGet, cacheSet, cacheDel, cacheDelByPattern, CACHE_KEYS,
} = require("../utils/cacheHelper");

// ─── HELPERS ─────────────────────────────────────────────────────────────────

const _listKey = (q) => {
    const { page = 1, limit = 10, search = "", status = "", department = "", sort = "createdAt", order = "DESC" } = q;
    return `${CACHE_KEYS.EMPLOYEE_LIST}${page}:${limit}:${search}:${status}:${department}:${sort}:${order}`;
};

const _userInclude = {
    model: User,
    as: "user",
    attributes: ["id", "email", "role", "isActive"],
};

// ─── GET ALL ─────────────────────────────────────────────────────────────────

const getAllEmployees = async (query) => {
    const cacheKey = _listKey(query);
    const cached = await cacheGet(cacheKey);
    if (cached) {
        logger.debug("Employee list served from cache");
        return { ...cached, fromCache: true };
    }

    const {
        page = 1,
        limit = 10,
        search,
        status,
        department,
        sort = "createdAt",
        order = "DESC",
    } = query;

    const safePage = Math.max(1, parseInt(page));
    const safeLimit = Math.min(100, Math.max(1, parseInt(limit)));
    const offset = (safePage - 1) * safeLimit;

    const ALLOWED_SORT = ["name", "designation", "status", "createdAt", "joiningDate"];
    const safeSort = ALLOWED_SORT.includes(sort) ? sort : "createdAt";
    const safeOrder = order.toUpperCase() === "ASC" ? "ASC" : "DESC";

    const where = {};

    if (search) {
        where[Op.or] = [
            { name: { [Op.iLike]: `%${search}%` } },
            { companyEmail: { [Op.iLike]: `%${search}%` } },
            { designation: { [Op.iLike]: `%${search}%` } },
        ];
    }

    if (status) where.status = status;
    if (department) where.department = { [Op.iLike]: `%${department}%` };

    const { count, rows } = await Employee.findAndCountAll({
        where,
        include: [_userInclude],
        order: [[safeSort, safeOrder]],
        limit: safeLimit,
        offset,
        distinct: true,
    });

    const result = { count, rows };
    await cacheSet(cacheKey, result);

    return { ...result, fromCache: false };
};


const getEmployeeById = async (id) => {
    const cacheKey = `${CACHE_KEYS.EMPLOYEE_SINGLE}${id}`;
    const cached = await cacheGet(cacheKey);
    if (cached) return cached;

    const employee = await Employee.findOne({
        where: { id },
        include: [_userInclude],
    });

    if (!employee) throw new AppError("Employee not found.", 404);

    await cacheSet(cacheKey, employee);
    return employee;
};

// ─── CREATE ──────────────────────────────────────────────────────────────────

const createEmployee = async ({ name, email, password, role = "employee", mobileNumber, designation, department, joiningDate }) => {
    const [existingUser, existingEmp] = await Promise.all([
        User.findOne({ where: { email } }),
        Employee.findOne({ where: { companyEmail: email } }),
    ]);

    if (existingUser || existingEmp) {
        throw new AppError("An employee with this email already exists.", 409);
    }

    const { user, employee } = await sequelize.transaction(async (t) => {
        const user = await User.create({ email, password, role }, { transaction: t });
        const employee = await Employee.create(
            { userId: user.id, name, companyEmail: email, mobileNumber, designation, department, joiningDate, status: "active" },
            { transaction: t }
        );
        return { user, employee };
    });

    await cacheDelByPattern(`${CACHE_KEYS.EMPLOYEE_LIST}*`);

    logger.info("Employee created:", { employeeId: employee.id });

    return employee.reload({ include: [_userInclude] });
};

// ─── UPDATE ──────────────────────────────────────────────────────────────────

const updateEmployee = async (id, data, requestingUser) => {
    if (requestingUser.role === "employee" && requestingUser.employeeId !== id) {
        throw new AppError("You are not permitted to update another employee's profile.", 403);
    }

    const employee = await Employee.findByPk(id);
    if (!employee) throw new AppError("Employee not found.", 404);

    if (data.companyEmail && data.companyEmail !== employee.companyEmail) {
        const taken = await Employee.findOne({ where: { companyEmail: data.companyEmail } });
        if (taken) throw new AppError("This email is already assigned to another employee.", 409);

        await User.update({ email: data.companyEmail }, { where: { id: employee.userId } });
    }

    const ALLOWED = ["name", "companyEmail", "mobileNumber", "designation", "status", "department", "joiningDate"];
    const updateData = {};
    ALLOWED.forEach((f) => { if (data[f] !== undefined) updateData[f] = data[f]; });

    if (requestingUser.role === "employee" && updateData.status) {
        delete updateData.status;
    }

    await employee.update(updateData);

    await cacheDel(`${CACHE_KEYS.EMPLOYEE_SINGLE}${id}`);
    await cacheDelByPattern(`${CACHE_KEYS.EMPLOYEE_LIST}*`);

    logger.info("Employee updated:", { employeeId: id });

    return employee.reload({ include: [_userInclude] });
};

// ─── DELETE (SOFT) ───────────────────────────────────────────────────────────


const deleteEmployee = async (id) => {
    const employee = await Employee.findByPk(id);
    if (!employee) throw new AppError("Employee not found.", 404);

    await sequelize.transaction(async (t) => {
        await User.update({ isActive: false }, { where: { id: employee.userId }, transaction: t });
        await employee.destroy({ transaction: t });
    });

    await cacheDel(`${CACHE_KEYS.EMPLOYEE_SINGLE}${id}`);
    await cacheDelByPattern(`${CACHE_KEYS.EMPLOYEE_LIST}*`);

    logger.info("Employee deleted (soft):", { employeeId: id });
};

module.exports = { getAllEmployees, getEmployeeById, createEmployee, updateEmployee, deleteEmployee };
