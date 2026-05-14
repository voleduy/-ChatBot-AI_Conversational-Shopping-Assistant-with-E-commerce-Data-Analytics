'use strict';

const ApiResponse = require('../utils/apiResponse');

/**
 * Factory: returns an Express middleware that validates req.body against a Joi schema.
 * @param {import('joi').Schema} schema
 */
const validate = (schema) => (req, res, next) => {
  const { error } = schema.validate(req.body, { abortEarly: false, stripUnknown: true });
  if (error) {
    const message = error.details.map((d) => d.message.replace(/"/g, '')).join('; ');
    return ApiResponse.badRequest(res, message);
  }
  next();
};

module.exports = validate;
