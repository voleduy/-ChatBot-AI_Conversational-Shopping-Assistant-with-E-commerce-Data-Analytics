'use strict';

/**
 * Standard API response helper.
 */
class ApiResponse {
  /**
   * @param {import('express').Response} res
   * @param {number} statusCode
   * @param {boolean} success
   * @param {string} message
   * @param {any} [data]
   * @param {object} [meta]  - pagination meta, etc.
   */
  static send(res, statusCode, success, message, data = null, meta = null) {
    const payload = { success, message };
    if (data !== null) payload.data = data;
    if (meta !== null) payload.meta = meta;
    return res.status(statusCode).json(payload);
  }

  static ok(res, message, data, meta)    { return this.send(res, 200, true,  message, data, meta); }
  static created(res, message, data)     { return this.send(res, 201, true,  message, data); }
  static noContent(res)                  { return res.status(204).end(); }
  static badRequest(res, message)        { return this.send(res, 400, false, message); }
  static unauthorized(res, message)      { return this.send(res, 401, false, message || 'Unauthorized'); }
  static forbidden(res, message)         { return this.send(res, 403, false, message || 'Forbidden'); }
  static notFound(res, message)          { return this.send(res, 404, false, message || 'Resource not found'); }
  static conflict(res, message)          { return this.send(res, 409, false, message); }
  static serverError(res, message)       { return this.send(res, 500, false, message || 'Internal server error'); }
}

module.exports = ApiResponse;
