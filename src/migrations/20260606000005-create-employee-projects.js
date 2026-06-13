"use strict";

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("employee_projects", {
            // ─── PRIMARY KEY ───────────────────────────────────────────────────────
            id: {
                type: Sequelize.UUID,
                defaultValue: Sequelize.UUIDV4,
                primaryKey: true,
                allowNull: false,
            },

            // ─── FOREIGN KEY → employees ───────────────────────────────────────────
            employeeId: {
                type: Sequelize.UUID,
                allowNull: false,
                references: {
                    model: "employees",
                    key: "id",
                },
                onUpdate: "CASCADE",
                onDelete: "CASCADE",
            },

            // ─── FOREIGN KEY → projects ────────────────────────────────────────────
            projectId: {
                type: Sequelize.UUID,
                allowNull: false,
                references: {
                    model: "projects",
                    key: "id",
                },
                onUpdate: "CASCADE",
                onDelete: "CASCADE",
            },

            // ─── FOREIGN KEY → who assigned this employee to project ──────────────
            assignedBy: {
                type: Sequelize.UUID,
                allowNull: true,
                references: {// The manager who did the assignment
                    key: "id",
                },
                onUpdate: "CASCADE",
                onDelete: "SET NULL",
                comment: "The manager or admin who assigned this employee to this project",
            },

            // ─── ROLE ON PROJECT ──────────────────────────────────────────────────
            roleOnProject: {
                type: Sequelize.STRING(100),
                allowNull: true,
                comment: "The employee's specific role within this project",
            },

            // ─── ASSIGNMENT STATUS ────────────────────────────────────────────────
            isActive: {
                type: Sequelize.BOOLEAN,
                allowNull: false,
                defaultValue: true,
                comment: "Set false when employee is removed from project (keeps audit history)",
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
        });

        // ─── INDEXES ─────────────────────────────────────────────────────────────

        await queryInterface.addIndex(
            "employee_projects",
            ["employeeId", "projectId"],
            {
                name: "emp_proj_unique_assignment_idx",
                unique: true,

            }
        );

        await queryInterface.addIndex("employee_projects", ["employeeId"], {
            name: "emp_proj_employee_id_idx",

        });

        await queryInterface.addIndex("employee_projects", ["projectId"], {
            name: "emp_proj_project_id_idx",
        });
    },

    async down(queryInterface, Sequelize) {
        await queryInterface.dropTable("employee_projects");
    },
};
