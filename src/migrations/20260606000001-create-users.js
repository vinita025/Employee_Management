"use strict";

module.exports = {

    async up(queryInterface, Sequelize) {
        await queryInterface.createTable(
            "users", // ← The actual table name in PostgreSQL
            {
                // ─── PRIMARY KEY ─────────────────────────────────────────────────────
                id: {
                    type: Sequelize.UUID,
                    defaultValue: Sequelize.UUIDV4,
                    primaryKey: true,
                    allowNull: false,
                },


                // ─── AUTHENTICATION FIELDS ────────────────────────────────────────────
                email: {
                    type: Sequelize.STRING(255),
                    allowNull: false,
                    unique: true,
                },

                password: {
                    type: Sequelize.STRING(255),
                    allowNull: false,
                },

                // ─── ROLE-BASED ACCESS CONTROL ────────────────────────────────────────
                role: {
                    type: Sequelize.ENUM("admin", "manager", "employee"),
                    allowNull: false,
                    defaultValue: "employee",   // If no role specified during creation, defaults to "employee"
                },

                // ─── ACCOUNT STATUS ───────────────────────────────────────────────────
                isActive: {
                    type: Sequelize.BOOLEAN,
                    allowNull: false,
                    defaultValue: true,
                    comment: "Soft-disable login without deleting the user record",
                },

                // ─── TOKEN STORAGE (for logout / refresh token invalidation) ──────────
                refreshToken: {
                    type: Sequelize.TEXT,
                    allowNull: true,
                    comment: "Stores the latest refresh token; cleared on logout",
                },

                // ─── TIMESTAMPS ───────────────────────────────────────────────────────
                createdAt: {
                    type: Sequelize.DATE,
                    allowNull: false,
                },

                updatedAt: {
                    type: Sequelize.DATE,
                    allowNull: false,
                },

                // ─── SOFT DELETE ──────────────────────────────────────────────────────
                deletedAt: {
                    type: Sequelize.DATE,
                    allowNull: true,      // Null = record is active; has a date = record is "deleted"
                    comment: "Paranoid/soft-delete: record stays in DB but is treated as deleted",
                },
            }
        );

        // ─── INDEXES ─────────────────────────────────────────────────────────────
        // Indexes speed up database queries on frequently searched columns

        await queryInterface.addIndex("users", ["email"], {
            name: "users_email_idx",
            unique: true,
        });

        await queryInterface.addIndex("users", ["role"], {
            name: "users_role_idx",
        });
    },


    async down(queryInterface, Sequelize) {
        await queryInterface.dropTable("users");
    },
};
