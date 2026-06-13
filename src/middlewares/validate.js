"use strict";


const { validationResult } = require("express-validator");
const AppErrorClass = require("../utils/AppError");

const validate = (req, res, next) => {
    const errors = validationResult(req);


    if (errors.isEmpty()) return next();


    const formatted = errors.array().map((err) => ({
        field: err.path || err.param,
        message: err.msg,
    }));


    const summary = formatted.map((e) => `${e.field}: ${e.message}`).join("; ");

    return next(new AppErrorClass(`Validation failed — ${summary}`, 422));
};

module.exports = validate;
