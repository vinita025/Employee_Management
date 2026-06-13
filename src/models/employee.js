"use strict";

const { Model, DataTypes } = require("sequelize");

module.exports = (sequelize) => {
    class Employee extends Model { }

    Employee.init(
        {
            // ── PRIMARY KEY ────────────────────────────────────────────────────────
            id: {
                type: DataTypes.UUID,
                defaultValue: DataTypes.UUIDV4,
                primaryKey: true,
                allowNull: false,
            },

            // ── FK → users ─────────────────────────────────────────────────────────
            userId: {
                type: DataTypes.UUID,
                allowNull: false,
                unique: true,
            },

            // ── PERSONAL & PROFESSIONAL INFO ───────────────────────────────────────
            name: {
                type: DataTypes.STRING(150),
                allowNull: false,
                validate: {
                    notEmpty: true,
                    len: [2, 150],
                },
            },

            companyEmail: {
                type: DataTypes.STRING(255),
                allowNull: false,
                unique: true,
                validate: {
                    isEmail: true,
                    notEmpty: true,
                },
            },

            mobileNumber: {
                type: DataTypes.STRING(20),
                allowNull: true,
                validate: {
                    is: /^[+]?[\d\s\-(). ]{7,20}$/i,
                },
            },

            designation: {
                type: DataTypes.STRING(100),
                allowNull: true,
            },

            // ── STATUS ─────────────────────────────────────────────────────────────
            status: {
                type: DataTypes.ENUM("active", "inactive", "on_leave", "terminated"),
                allowNull: false,
                defaultValue: "active",
                validate: {
                    isIn: [["active", "inactive", "on_leave", "terminated"]],
                },
            },

            // ── OPTIONAL FIELDS ────────────────────────────────────────────────────
            department: {
                type: DataTypes.STRING(100),
                allowNull: true,
            },

            joiningDate: {
                type: DataTypes.DATEONLY,
                allowNull: true,
                validate: {
                    isDate: true,
                },
            },
        },
        {
            sequelize,
            modelName: "Employee",
            tableName: "employees",
            timestamps: true,
            paranoid: true,
        }
    );

    return Employee;
};
