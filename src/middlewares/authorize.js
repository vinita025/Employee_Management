"use strict";


const AppError = require("../utils/AppError");

const authorize = (...roles) => {
    return (req, res, next) => {
        // Safety check: authenticate must have run first
        if (!req.user) {
            return next(
                new AppError("Authentication required. Please login first.", 401)
            );
        }

        // Check if the logged-in user's role is in the allowed list
        if (!roles.includes(req.user.role)) {
            return next(
                new AppError(
                    `Access denied. This action requires one of the following roles: ${roles.join(", ")}.`,
                    403
                )
            );
        }


        next();
    };
};

module.exports = authorize;
