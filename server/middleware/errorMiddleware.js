// Custom error classes for standardized responses
class AppError extends Error {
  constructor(message, statusCode = 400, isOperational = true) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    Error.captureStackTrace(this, this.constructor);
  }
}

class ValidationError extends AppError {
  constructor(message = 'Validation failed') {
    super(message, 400);
    this.errorType = 'validation_failed';
  }
}

class NotFoundError extends AppError {
  constructor(message = 'Resource not found') {
    super(message, 404);
    this.errorType = 'not_found';
  }
}

class BadRequestError extends AppError {
  constructor(message = 'Bad request') {
    super(message, 400);
    this.errorType = 'bad_request';
  }
}

const errorMiddleware = (error, req, res, next) => {
  // Log internal errors for debugging (in production, use a proper logger)
  if (process.env.NODE_ENV === 'development') {
    console.error('Error:', error.stack);
  }

  // Handle malformed JSON bodies — express.json() throws a SyntaxError with
  // a body-parser status of 400
  if (error.type === 'entity.parse.failed' ||
      (error instanceof SyntaxError && (error.status === 400 || error.statusCode === 400))) {
    return res.status(400).json({
      error: 'malformed_json',
      message: 'Request body must be valid JSON'
    });
  }

  // Handle oversized bodies
  if (error.type === 'entity.too.large') {
    return res.status(400).json({
      error: 'payload_too_large',
      message: 'Request body exceeds the maximum allowed size'
    });
  }

  // Handle Mongoose CastError - invalid ObjectId
  if (error.name === 'CastError') {
    return res.status(400).json({
      error: 'invalid_id',
      message: 'Invalid resource identifier format'
    });
  }

  // Handle Mongoose ValidationError - sanitize field names
  if (error.name === 'ValidationError') {
    const issues = Object.entries(error.errors).map(([field, err]) => ({
      field,
      message: err.message
    }));
    return res.status(400).json({
      error: 'validation_failed',
      message: 'Request validation failed',
      issues
    });
  }

  // Handle Mongoose MongoServerError - duplicate key and other DB errors
  if (error.code === 11000) {
    const fields = Object.keys(error.keyPattern || {});
    return res.status(400).json({
      error: 'duplicate_key',
      message: 'Duplicate value already exists',
      fields: fields
    });
  }

  // Handle Mongoose error codes
  if (error.name === 'MongoServerError') {
    return res.status(400).json({
      error: 'database_error',
      message: 'Database operation failed'
    });
  }

  // Handle custom application errors
  if (error instanceof AppError) {
    return res.status(error.statusCode).json({
      error: error.errorType || 'app_error',
      message: error.message
    });
  }

  // All other errors - 500 Internal Server Error (no stack traces to client)
  res.status(500).json({
    error: 'internal_error',
    message: 'An unexpected error occurred'
  });
};

module.exports = { errorMiddleware, AppError, ValidationError, NotFoundError, BadRequestError };
