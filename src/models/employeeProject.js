"use strict";

const { Model, DataTypes } = require("sequelize");

module.exports = (sequelize) => {
    class EmployeeProject extends Model { }

    EmployeeProject.init(
        {
            // ── PRIMARY KEY ────────────────────────────────────────────────────────
            id: {
                type: DataTypes.UUID,
                defaultValue: DataTypes.UUIDV4,
                primaryKey: true,
                allowNull: false,
            },

            // ── FK → employees (the assigned employee) ────────────────────────────
            employeeId: {
                type: DataTypes.UUID,
                allowNull: false,
            },

            // ── FK → projects ─────────────────────────────────────────────────────
            projectId: {
                type: DataTypes.UUID,
                allowNull: false,
            },

            // ── FK → employees (who performed the assignment) ─────────────────────

            assignedBy: {
                type: DataTypes.UUID,
                allowNull: true,
            },

            // ── ROLE ON THIS PROJECT ──────────────────────────────────────────────     
            roleOnProject: {
                type: DataTypes.STRING(100),
                allowNull: true,
            },

            // ── ASSIGNMENT ACTIVE FLAG ────────────────────────────────────────────
            isActive: {
                type: DataTypes.BOOLEAN,
                allowNull: false,
                defaultValue: true,
            },
        },
        {
            sequelize,
            modelName: "EmployeeProject",
            tableName: "employee_projects",
            timestamps: true,
            paranoid: false,
        }
    );

    return EmployeeProject;
};
