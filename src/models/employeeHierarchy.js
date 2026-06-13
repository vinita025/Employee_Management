"use strict";

const { Model, DataTypes } = require("sequelize");

module.exports = (sequelize) => {
    class EmployeeHierarchy extends Model { }

    EmployeeHierarchy.init(
        {
            // ── PRIMARY KEY ────────────────────────────────────────────────────────
            id: {
                type: DataTypes.UUID,
                defaultValue: DataTypes.UUIDV4,
                primaryKey: true,
                allowNull: false,
            },

            // ── FK → employees (the subordinate) ──────────────────────────────────
            employeeId: {
                type: DataTypes.UUID,
                allowNull: false,
            },

            // ── FK → employees (the manager) ──────────────────────────────────────
            managerId: {
                type: DataTypes.UUID,
                allowNull: false,
            },

            // ── HIERARCHY LEVEL NAME ───────────────────────────────────────────────
            levelName: {
                type: DataTypes.STRING(100),
                allowNull: false,
                validate: {
                    notEmpty: true,
                },
            },

            // ── ACTIVE FLAG ────────────────────────────────────────────────────────
            isActive: {
                type: DataTypes.BOOLEAN,
                allowNull: false,
                defaultValue: true,
            },
        },
        {
            sequelize,
            modelName: "EmployeeHierarchy",
            tableName: "employee_hierarchies",
            timestamps: true,
            paranoid: false,
        }
    );

    return EmployeeHierarchy;
};
