"use strict";

const { Sequelize } = require("sequelize");
require("dotenv").config();

// ─── DATABASE CONNECTION ─────────────────────────────────────────────────────
const sequelize = new Sequelize(
    process.env.DB_NAME,
    process.env.DB_USER,
    process.env.DB_PASSWORD,
    {
        host: process.env.DB_HOST,
        port: parseInt(process.env.DB_PORT) || 5432,
        dialect: "postgres",
        logging: false,
        pool: {
            max: 10,
            min: 2,
            acquire: 30000,
            idle: 10000,
        },
    }
);

// ─── IMPORT & INITIALISE MODELS ──────────────────────────────────────────────


const User = require("./user")(sequelize);
const Employee = require("./employee")(sequelize);
const EmployeeHierarchy = require("./employeeHierarchy")(sequelize);
const Project = require("./project")(sequelize);
const EmployeeProject = require("./employeeProject")(sequelize);
const Task = require("./task")(sequelize);

// ─── ASSOCIATIONS ─────────────────────────────────────────────────────────────

// ── 1. User <-> Employee  (1 : 1) ───────────────────────────────────────────
User.hasOne(Employee, {
    foreignKey: "userId",
    as: "employee",
    onDelete: "CASCADE",
});
Employee.belongsTo(User, {
    foreignKey: "userId",
    as: "user",
});

// ── 2. Employee ↔ EmployeeHierarchy  (self-referential) ───────────────────
Employee.hasMany(EmployeeHierarchy, {
    foreignKey: "employeeId",
    as: "managersHierarchy",
});

Employee.hasMany(EmployeeHierarchy, {
    foreignKey: "managerId",
    as: "subordinatesHierarchy",
});
EmployeeHierarchy.belongsTo(Employee, {
    foreignKey: "employeeId",
    as: "employee",
});
EmployeeHierarchy.belongsTo(Employee, {
    foreignKey: "managerId",
    as: "manager",
});

// ── 3. Employee ↔ Project  (M : M through EmployeeProject) ────────────────
Employee.belongsToMany(Project, {
    through: EmployeeProject,
    foreignKey: "employeeId",
    as: "projects",
});
Project.belongsToMany(Employee, {
    through: EmployeeProject,
    foreignKey: "projectId",
    as: "employees",
});

EmployeeProject.belongsTo(Employee, { foreignKey: "employeeId", as: "employee" });
EmployeeProject.belongsTo(Project, { foreignKey: "projectId", as: "project" });
EmployeeProject.belongsTo(Employee, { foreignKey: "assignedBy", as: "assigner" });

// ── 4. Project → Employee  (creator) ──────────────────────────────────────
Project.belongsTo(Employee, {
    foreignKey: "createdBy",
    as: "creator",
});
Employee.hasMany(Project, {
    foreignKey: "createdBy",
    as: "createdProjects",
});

// ── 5. Task ↔ Project   ────────────────────────────────────────────
Task.belongsTo(Project, {
    foreignKey: "projectId",
    as: "project",
});
Project.hasMany(Task, {
    foreignKey: "projectId",
    as: "tasks",
});

// ── 6. Task ↔ Employee  (assigned to / assigned by) ───────────────────────
Task.belongsTo(Employee, {
    foreignKey: "assignedTo",
    as: "assignee",
});
Task.belongsTo(Employee, {
    foreignKey: "assignedBy",
    as: "assigner",
});
Employee.hasMany(Task, {
    foreignKey: "assignedTo",
    as: "assignedTasks",
});
Employee.hasMany(Task, {
    foreignKey: "assignedBy",
    as: "createdTasks",
});

// ─── EXPORTS ─────────────────────────────────────────────────────────────────
module.exports = {
    sequelize,
    Sequelize,
    User,
    Employee,
    EmployeeHierarchy,
    Project,
    EmployeeProject,
    Task,
};
