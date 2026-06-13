"use strict";

/** @type {import('sequelize-cli').Migration} */
module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("projects", {
            // ─── PRIMARY KEY ───────────────────────────────────────────────────────
            id: {
                type: Sequelize.UUID,
                defaultValue: Sequelize.UUIDV4,
                primaryKey: true,
                allowNull: false,
            },

            // ─── BASIC PROJECT INFO ────────────────────────────────────────────────
            name: {
                type: Sequelize.STRING(200),
                allowNull: false,
            },

            description: {
                type: Sequelize.TEXT,
                allowNull: true,
            },

            // ─── PROJECT STATUS / LIFECYCLE ────────────────────────────────────────
            status: {
                type: Sequelize.ENUM(
                    "pending",
                    "active",
                    "on_hold",
                    "completed",
                    "cancelled"
                ),
                allowNull: false,
                defaultValue: "pending",
            },

            startDate: {
                type: Sequelize.DATEONLY,
                allowNull: true,
            },

            endDate: {
                type: Sequelize.DATEONLY,
                allowNull: true,
            },

            // ─── FOREIGN KEY → who created/owns this project ──────────────────────
            createdBy: {
                type: Sequelize.UUID,
                allowNull: false,
                references: {
                    model: "employees",
                    key: "id",
                },
                onUpdate: "CASCADE",
                onDelete: "RESTRICT",
                comment: "The manager or admin who created this project",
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

        await queryInterface.addIndex("projects", ["status"], {
            name: "projects_status_idx",

        });

        await queryInterface.addIndex("projects", ["createdBy"], {
            name: "projects_created_by_idx",

        });

        await queryInterface.addIndex("projects", ["name"], {
            name: "projects_name_idx",

        });
    },

    async down(queryInterface, Sequelize) {
        await queryInterface.dropTable("projects");
    },
};
