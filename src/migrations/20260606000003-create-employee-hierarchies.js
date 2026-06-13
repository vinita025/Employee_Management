"use strict";


module.exports = {
    async up(queryInterface, Sequelize) {
        await queryInterface.createTable("employee_hierarchies", {
            // ─── PRIMARY KEY ───────────────────────────────────────────────────────
            id: {
                type: Sequelize.UUID,
                defaultValue: Sequelize.UUIDV4,
                primaryKey: true,
                allowNull: false,
            },

            // ─── FOREIGN KEY → employees (the subordinate/reportee) ───────────────
            employeeId: {
                type: Sequelize.UUID,
                allowNull: false,
                references: {
                    model: "employees",
                    key: "id",
                },
                onUpdate: "CASCADE",
                onDelete: "CASCADE",
                comment: "The employee who is being managed (the subordinate)",
            },

            // ─── FOREIGN KEY → employees (the manager/superior) ──────────────────
            managerId: {
                type: Sequelize.UUID,
                allowNull: false,
                references: {
                    model: "employees",
                    key: "id",
                },
                onUpdate: "CASCADE",
                onDelete: "CASCADE",
                comment: "The employee acting as the manager (the superior)",
            },

            // ─── HIERARCHY LEVEL ──────────────────────────────────────────────────
            levelName: {
                type: Sequelize.STRING(100),
                allowNull: false,
                comment: "Human-readable hierarchy level name. Uniquely identifies the level — no numeric duplicate needed.",
            },

            // ─── STATUS OF THIS HIERARCHY LINK ────────────────────────────────────
            isActive: {
                type: Sequelize.BOOLEAN,
                allowNull: false,
                defaultValue: true,
                comment:
                    "Set to false when the hierarchy changes, instead of deleting the record (audit trail)",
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

        await queryInterface.addIndex("employee_hierarchies", ["employeeId"], {
            name: "emp_hierarchy_employee_id_idx",

        });

        await queryInterface.addIndex("employee_hierarchies", ["managerId"], {
            name: "emp_hierarchy_manager_id_idx",

        });


        await queryInterface.addIndex(
            "employee_hierarchies",
            ["employeeId", "levelName"],
            {
                name: "emp_hierarchy_active_level_unique_idx",
                unique: true,
                where: { isActive: true },
            }
        );
    },

    async down(queryInterface, Sequelize) {
        await queryInterface.dropTable("employee_hierarchies");
    },
};
