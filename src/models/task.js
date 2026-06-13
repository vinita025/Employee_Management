"use strict";


const { Model, DataTypes } = require("sequelize");

module.exports = (sequelize) => {
    class Task extends Model { }

    Task.init(
        {
            // ── PRIMARY KEY ────────────────────────────────────────────────────────
            id: {
                type: DataTypes.UUID,
                defaultValue: DataTypes.UUIDV4,
                primaryKey: true,
                allowNull: false,
            },

            // ── TASK CONTENT ──────────────────────────────────────────────────────
            title: {
                type: DataTypes.STRING(255),
                allowNull: false,
                validate: {
                    notEmpty: true,
                    len: [2, 255],
                },
            },

            description: {
                type: DataTypes.TEXT,
                allowNull: true,
            },

            // ── STATUS ─────────────────────────────────────────────────────────────
            status: {
                type: DataTypes.ENUM(
                    "todo",
                    "in_progress",
                    "in_review",
                    "completed",
                    "blocked"
                ),
                allowNull: false,
                defaultValue: "todo",
                validate: {
                    isIn: [["todo", "in_progress", "in_review", "completed", "blocked"]],
                },
            },

            // ── PRIORITY ──────────────────────────────────────────────────────────
            priority: {
                type: DataTypes.ENUM("low", "medium", "high", "critical"),
                allowNull: false,
                defaultValue: "medium",
                validate: {
                    isIn: [["low", "medium", "high", "critical"]],
                },
            },

            // ── DEADLINE ──────────────────────────────────────────────────────────
            dueDate: {
                type: DataTypes.DATEONLY,
                allowNull: true,
                validate: {
                    isDate: true,
                },
            },

            // ── FK → projects ─────────────────────────────────────────────────────
            projectId: {
                type: DataTypes.UUID,
                allowNull: false,
            },

            // ── FK → employees (assignee) ─────────────────────────────────────────
            assignedTo: {
                type: DataTypes.UUID,
                allowNull: true,
            },

            // ── FK → employees (manager who assigned) ────────────────────────────
            assignedBy: {
                type: DataTypes.UUID,
                allowNull: true,
            },

            completedAt: {
                type: DataTypes.DATE,
                allowNull: true,
            },
        },
        {
            sequelize,
            modelName: "Task",
            tableName: "tasks",
            timestamps: true,
            paranoid: true,

            hooks: {
                beforeUpdate: (task) => {
                    if (task.changed("status")) {
                        if (task.status === "completed") {
                            task.completedAt = new Date();
                        } else {
                            task.completedAt = null;
                        }
                    }
                },
            },
        }
    );

    return Task;
};
