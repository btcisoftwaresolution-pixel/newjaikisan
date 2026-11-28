class ApiError extends Error {
  constructor(statusCode, message, isOperational = true, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.status = statusCode; // for express middleware compatibility
    this.isOperational = isOperational;
    this.details = details;
    Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(msg = 'Bad Request', details = null) {
    return new ApiError(400, msg, true, details);
  }

  static unauthorized(msg = 'Unauthorized') {
    return new ApiError(401, msg, true);
  }

  static forbidden(msg = 'Forbidden') {
    return new ApiError(403, msg, true);
  }

  static notFound(msg = 'Not Found') {
    return new ApiError(404, msg, true);
  }

  static conflict(msg = 'Conflict') {
    return new ApiError(409, msg, true);
  }

  static internal(msg = 'Internal Server Error') {
    return new ApiError(500, msg, false);
  }
}

module.exports = ApiError;
