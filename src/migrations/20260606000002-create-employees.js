"use strict";

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("employees", {
            // ─── PRIMARY KEY ───────────────────────────────────────────────────────
            id: {
                type: Sequelize.UUID,
                defaultValue: Sequelize.UUIDV4,
                primaryKey: true,
                allowNull: false,
            },

            // ─── FOREIGN KEY → users ───────────────────────────────────────────────
            userId: {
                type: Sequelize.UUID,
                allowNull: false,
                unique: true,
                references: {
                    model: "users",
                    key: "id",
                },
                onUpdate: "CASCADE",
                onDelete: "CASCADE",

            },

            // ─── PERSONAL & PROFESSIONAL INFO ─────────────────────────────────────
            name: {
                type: Sequelize.STRING(150),
                allowNull: false,
            },

            companyEmail: {
                type: Sequelize.STRING(255),
                allowNull: false,
                unique: true,
                comment: "Professional email ",
            },

            mobileNumber: {
                type: Sequelize.STRING(20),
                allowNull: true,
            },

            designation: {
                type: Sequelize.STRING(100),
                allowNull: true,
            },

            // ─── EMPLOYEE STATUS ───────────────────────────────────────────────────
            status: {
                type: Sequelize.ENUM(
                    "active",
                    "inactive",
                    "on_leave",
                    "terminated"
                ),
                allowNull: false,
                defaultValue: "active",
            },

            // ─── DEPARTMENT  ──────────────────────────────────
            department: {
                type: Sequelize.STRING(100),
                allowNull: true,
            },

            // ─── DATE OF JOINING ───────────────────────────────────────────────────
            joiningDate: {
                type: Sequelize.DATEONLY,
                allowNull: true,
            },

            // ─── TIMESTAMPS ────────────────────────────────────────────────────────
            createdAt: {
                type: Sequelize.DATE,
                allowNull: false,
            },

            updatedAt: {
                type: Sequelize.DATE,
                allowNull: false,
            },

            // ─── SOFT DELETE ───────────────────────────────────────────────────────
            deletedAt: {
                type: Sequelize.DATE,
                allowNull: true,
            },
        });

        // ─── INDEXES ─────────────────────────────────────────────────────────────

        await queryInterface.addIndex("employees", ["userId"], {
            name: "employees_user_id_idx",
        });

        await queryInterface.addIndex("employees", ["companyEmail"], {
            name: "employees_company_email_idx",
            unique: true,
        });

        await queryInterface.addIndex("employees", ["status"], {
            name: "employees_status_idx",
        });
    },

    async down(queryInterface, Sequelize) {
        await queryInterface.dropTable("employees");
    },
};
