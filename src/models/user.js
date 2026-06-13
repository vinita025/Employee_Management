"use strict";

const { Model, DataTypes } = require("sequelize");
const bcrypt = require("bcryptjs");


module.exports = (sequelize) => {
    class User extends Model {
        async comparePassword(candidatePassword) {
            return bcrypt.compare(candidatePassword, this.password);
        }

        toSafeJSON() {
            const values = this.toJSON();
            delete values.password;
            delete values.refreshToken;
            return values;
        }
    }

    User.init(
        {
            // ── PRIMARY KEY ────────────────────────────────────────────────────────
            id: {
                type: DataTypes.UUID,
                defaultValue: DataTypes.UUIDV4,
                primaryKey: true,
                allowNull: false,
            },

            // ── AUTHENTICATION ─────────────────────────────────────────────────────
            email: {
                type: DataTypes.STRING(255),
                allowNull: false,
                unique: true,
                validate: {
                    isEmail: true,
                    notEmpty: true,
                },
            },

            password: {
                type: DataTypes.STRING(255),
                allowNull: false,
            },

            // ── ROLE ───────────────────────────────────────────────────────────────
            role: {
                type: DataTypes.ENUM("admin", "manager", "employee"),
                allowNull: false,
                defaultValue: "employee",
                validate: {
                    isIn: [["admin", "manager", "employee"]],
                },
            },

            // ── ACCOUNT STATUS ────────────────────────────────────────────────────
            isActive: {
                type: DataTypes.BOOLEAN,
                allowNull: false,
                defaultValue: true,
            },

            // ── REFRESH TOKEN STORAGE ─────────────────────────────────────────────
            refreshToken: {
                type: DataTypes.TEXT,
                allowNull: true,
            },
        },
        {
            sequelize,
            modelName: "User",
            tableName: "users",
            timestamps: true,
            paranoid: true,

            hooks: {
                beforeCreate: async (user) => {
                    if (user.password) {
                        const salt = await bcrypt.genSalt(12);
                        user.password = await bcrypt.hash(user.password, salt);
                    }
                },

                beforeUpdate: async (user) => {
                    if (user.changed("password")) {
                        const salt = await bcrypt.genSalt(12);
                        user.password = await bcrypt.hash(user.password, salt);
                    }
                },
            },
        }
    );

    return User;
};
