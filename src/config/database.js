require("dotenv").config();

module.exports = {
    // ─── DEVELOPMENT ENVIRONMENT ───────────────────────────────────────────────
    development: {
        username: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME,
        host: process.env.DB_HOST,
        port: process.env.DB_PORT || 5432,
        dialect: process.env.DB_DIALECT,
        logging: false,
    },

    // ─── TEST ENVIRONMENT ──────────────────────────────────────────────────────
    test: {
        username: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: `${process.env.DB_NAME}_test`,  // Separate test DB to avoid data corruption
        host: process.env.DB_HOST,
        port: process.env.DB_PORT || 5432,
        dialect: process.env.DB_DIALECT,
        logging: false,
    },

    // ─── PRODUCTION ENVIRONMENT ────────────────────────────────────────────────
    production: {
        username: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME,
        host: process.env.DB_HOST,
        port: process.env.DB_PORT || 5432,
        dialect: process.env.DB_DIALECT,
        logging: false,
        // Connection pooling for production scalability
        pool: {
            max: 10,
            min: 2,
            acquire: 30000,
            idle: 10000,
        },
    },
};
