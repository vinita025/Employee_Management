"use strict";


const { Model, DataTypes } = require("sequelize");

module.exports = (sequelize) => {
    class Project extends Model { }

    Project.init(
        {
            // ── PRIMARY KEY ────────────────────────────────────────────────────────
            id: {
                type: DataTypes.UUID,
                defaultValue: DataTypes.UUIDV4,
                primaryKey: true,
                allowNull: false,
            },

            // ── BASIC INFO ─────────────────────────────────────────────────────────
            name: {
                type: DataTypes.STRING(200),
                allowNull: false,
                validate: {
                    notEmpty: true,
                    len: [2, 200],
                },
            },

            description: {
                type: DataTypes.TEXT,
                allowNull: true,
            },

            // ── LIFECYCLE STATUS ──────────────────────────────────────────────────
            status: {
                type: DataTypes.ENUM(
                    "pending",
                    "active",
                    "on_hold",
                    "completed",
                    "cancelled"
                ),
                allowNull: false,
                defaultValue: "pending",
                validate: {
                    isIn: [["pending", "active", "on_hold", "completed", "cancelled"]],
                },
            },

            // ── TIMELINE ──────────────────────────────────────────────────────────
            startDate: {
                type: DataTypes.DATEONLY,
                allowNull: true,
                validate: {
                    isDate: true,
                },
            },

            endDate: {
                type: DataTypes.DATEONLY,
                allowNull: true,
                validate: {
                    isDate: true,
                    isAfterStartDate(value) {
                        if (value && this.startDate && value < this.startDate) {
                            throw new Error("endDate must be on or after startDate");
                        }
                    },
                },
            },

            // ── FK → employees (who created this project) ─────────────────────────
            createdBy: {
                type: DataTypes.UUID,
                allowNull: false,
            },
        },
        {
            sequelize,
            modelName: "Project",
            tableName: "projects",
            timestamps: true,
            paranoid: true,
        }
    );

    return Project;
};
