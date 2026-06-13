"use strict";


const bcrypt = require("bcryptjs");
const { v4: uuidv4 } = require("uuid");

const ADMIN_EMAIL = "admin@ams.com";
const ADMIN_PASSWORD = "Admin@12345";

module.exports = {
    async up(queryInterface) {
        // Skip if an admin with this email already exists (idempotent re-runs)
        const [existing] = await queryInterface.sequelize.query(
            `SELECT id FROM users WHERE email = :email LIMIT 1`,
            { replacements: { email: ADMIN_EMAIL } }
        );
        if (existing.length > 0) return;

        const now = new Date();
        const userId = uuidv4();
        const employeeId = uuidv4();
        const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);

        // 1. Login account
        await queryInterface.bulkInsert("users", [
            {
                id: userId,
                email: ADMIN_EMAIL,
                password: passwordHash,
                role: "admin",
                isActive: true,
                refreshToken: null,
                createdAt: now,
                updatedAt: now,
            },
        ]);

        // 2. Linked employee profile
        await queryInterface.bulkInsert("employees", [
            {
                id: employeeId,
                userId,
                name: "System Admin",
                companyEmail: ADMIN_EMAIL,
                mobileNumber: null,
                designation: "Administrator",
                status: "active",
                department: "Management",
                joiningDate: null,
                createdAt: now,
                updatedAt: now,
            },
        ]);
    },

    async down(queryInterface) {
        await queryInterface.bulkDelete("employees", { companyEmail: ADMIN_EMAIL });
        await queryInterface.bulkDelete("users", { email: ADMIN_EMAIL });
    },
};
