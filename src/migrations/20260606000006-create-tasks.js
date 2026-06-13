"use strict";

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("tasks", {
            // ─── PRIMARY KEY ───────────────────────────────────────────────────────
            id: {
                type: Sequelize.UUID,
                defaultValue: Sequelize.UUIDV4,
                primaryKey: true,
                allowNull: false,
            },

            // ─── TASK CONTENT ─────────────────────────────────────────────────────
            title: {
                type: Sequelize.STRING(255),
                allowNull: false,
            },

            description: {
                type: Sequelize.TEXT,
                allowNull: true,
            },

            // ─── TASK STATUS ──────────────────────────────────────────────────────
            status: {
                type: Sequelize.ENUM(
                    "todo",
                    "in_progress",
                    "in_review",
                    "completed",
                    "blocked"
                ),
                allowNull: false,
                defaultValue: "todo",
            },

            // ─── TASK PRIORITY ────────────────────────────────────────────────────
            priority: {
                type: Sequelize.ENUM(
                    "low",
                    "medium",
                    "high",
                    "critical"
                ),
                allowNull: false,
                defaultValue: "medium",
            },

            // ─── DEADLINE ─────────────────────────────────────────────────────────
            dueDate: {
                type: Sequelize.DATEONLY,
                allowNull: true,
            },

            // ─── FOREIGN KEY → which project this task belongs to ─────────────────
            projectId: {
                type: Sequelize.UUID,
                allowNull: false,
                references: {
                    model: "projects",
                    key: "id",
                },
                onUpdate: "CASCADE",
                onDelete: "CASCADE",
                comment: "The project this task belongs to",
            },

            // ─── FOREIGN KEY → which employee the task is assigned to ─────────────
            assignedTo: {
                type: Sequelize.UUID,
                allowNull: true,
                references: {
                    model: "employees",
                    key: "id",
                },
                onUpdate: "CASCADE",
                onDelete: "SET NULL",
                comment: "The employee responsible for completing this task",
            },

            // ─── FOREIGN KEY → which manager assigned this task ───────────────────
            assignedBy: {
                type: Sequelize.UUID,
                allowNull: true,
                references: {
                    model: "employees",
                    key: "id",
                },
                onUpdate: "CASCADE",
                onDelete: "SET NULL",

                comment: "The manager who created and assigned this task",
            },

            // ─── COMPLETION TRACKING ──────────────────────────────────────────────
            completedAt: {
                type: Sequelize.DATE,
                allowNull: true,
                comment: "Automatically set when status changes to 'completed'",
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

        await queryInterface.addIndex("tasks", ["projectId"], {
            name: "tasks_project_id_idx",

        });

        await queryInterface.addIndex("tasks", ["assignedTo"], {
            name: "tasks_assigned_to_idx",

        });

        await queryInterface.addIndex("tasks", ["assignedBy"], {
            name: "tasks_assigned_by_idx",

        });

        await queryInterface.addIndex("tasks", ["status"], {
            name: "tasks_status_idx",

        });

        await queryInterface.addIndex("tasks", ["priority"], {
            name: "tasks_priority_idx",

        });

        await queryInterface.addIndex("tasks", ["dueDate"], {
            name: "tasks_due_date_idx",

        });

        await queryInterface.addIndex("tasks", ["assignedTo", "status"], {
            name: "tasks_employee_status_idx",

        });
    },

    async down(queryInterface, Sequelize) {
        await queryInterface.dropTable("tasks");
    },
};
