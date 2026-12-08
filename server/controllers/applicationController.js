const mongoose = require('mongoose');
const { NotFoundError, BadRequestError } = require('../middleware/errorMiddleware');

const Application = require('../models/application');

// Valid no-op fields that can be safely ignored (MongoDB operators)
const NOOP_FIELDS = ['$where', '$expr', '$jsonSchema', '$owner', '$accumulator'];
// Fields that should never be set directly by user input
const DANGEROUS_FIELDS = ['__proto__', 'constructor', 'prototype'];

const sanitizeQuery = (obj, depth = 0) => {
  // Scalars pass through untouched — only plain objects get walked
  if (obj == null || typeof obj !== 'object') return obj;

  // Operator objects ($gte/$lte etc.) are built by us from validated
  // primitives — pass through without touching their values
  if (Object.keys(obj).every((k) => k.startsWith('$'))) return obj;

  if (depth > 10) return obj;

  const sanitized = Array.isArray(obj) ? [] : {};
  for (const [key, value] of Object.entries(obj)) {
    if (DANGEROUS_FIELDS.includes(key)) continue;
    sanitized[key] = typeof value === 'object' && value !== null
      ? sanitizeQuery(value, depth + 1)
      : value;
  }
  return sanitized;
};

const ALLOWED_QUERY_KEYS = ['search', 'status', 'from', 'to', 'page', 'limit', 'sort'];
const ALLOWED_SORT_FIELDS = ['company', 'jobTitle', 'status', 'dateApplied'];
const ALLOWED_STATUSES = ['Applied', 'Interviewed', 'Offer', 'Rejected'];

const getApplications = async (req, res, next) => {
  const filter = { userId: req.userId };
  let search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { company: { $regex: escaped, $options: 'i' } },
      { jobTitle: { $regex: escaped, $options: 'i' } },
    ];
  }

  // Safe sort fields - never trust user input directly
  const allowedSortFields = ['company', 'jobTitle', 'status', 'dateApplied'];

  // Status filter - whitelist approach; only accept a plain string value.
  // (Express 5's querystring parser turns `status[$ne]=Applied` into the
  // literal key "status[$ne]" so this key is never an object — but any
  // bracket-notation key that slips through is rejected anyway since the
  // whitelist only contains plain names.)
  const allowedStatuses = ['Applied', 'Interviewed', 'Offer', 'Rejected'];
  const statusVal = req.query.status;
  if (statusVal !== undefined) {
    if (typeof statusVal !== 'string' || !allowedStatuses.includes(statusVal)) {
      return res.status(400).json({
        error: 'invalid_status',
        message: 'Invalid status value. Must be one of: Applied, Interviewed, Offer, Rejected'
      });
    }
    filter.status = statusVal;
  }

  // Date range filter with proper validation (string values only)
  let dateFilter = {};
  if (req.query.from !== undefined) {
    const fromVal = req.query.from;
    if (typeof fromVal !== 'string') {
      return res.status(400).json({
        error: 'invalid_date',
        message: 'Invalid "from" date format'
      });
    }
    const from = new Date(fromVal);
    if (Number.isNaN(from.getTime())) {
      return res.status(400).json({
        error: 'invalid_date',
        message: 'Invalid "from" date format'
      });
    }
    // Prevent future dates
    if (from > new Date()) {
      return res.status(400).json({
        error: 'invalid_date',
        message: '"from" date cannot be in the future'
      });
    }
    dateFilter.$gte = from;
  }

  if (req.query.to !== undefined) {
    const toVal = req.query.to;
    if (typeof toVal !== 'string') {
      return res.status(400).json({
        error: 'invalid_date',
        message: 'Invalid "to" date format'
      });
    }
    const to = new Date(toVal);
    if (Number.isNaN(to.getTime())) {
      return res.status(400).json({
        error: 'invalid_date',
        message: 'Invalid "to" date format'
      });
    }
    // Prevent future dates
    if (to > new Date()) {
      return res.status(400).json({
        error: 'invalid_date',
        message: '"to" date cannot be in the future'
      });
    }
    dateFilter.$lte = to;
  }

  if (Object.keys(dateFilter).length > 0) {
    filter.dateApplied = dateFilter;
  }

  // Safe pagination
  let page = req.query.page === undefined ? 1 : Number(req.query.page);
  if (!Number.isInteger(page) || page < 1) {
    return res.status(400).json({
      error: 'invalid_page',
      message: 'Page must be a positive integer'
    });
  }

  let limit = req.query.limit === undefined ? 10 : Number(req.query.limit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    return res.status(400).json({
      error: 'invalid_limit',
      message: 'Limit must be an integer between 1 and 100'
    });
  }

  // Safe sort field validation
  let sortField = req.query.sort || 'dateApplied';
  let sortOrder = 1;

  if (sortField.startsWith('-')) {
    sortOrder = -1;
    sortField = sortField.substring(1);
  }

  if (!allowedSortFields.includes(sortField)) {
    sortField = 'dateApplied';
    sortOrder = 1;
  }

  // Sanitize filters to prevent NoSQL injection
  const safeFilter = sanitizeQuery(filter);

  const skip = (page - 1) * limit;

  try {
    const [total, applications] = await Promise.all([
      Application.countDocuments(safeFilter),
      Application.find(safeFilter)
        .sort({ [sortField]: sortOrder })
        .skip(skip)
        .limit(limit)
        .lean() // Use lean for better performance
    ]);

    const totalPage = Math.ceil(total / limit);

    res.json({
      total,
      page,
      limit,
      totalPage,
      applications
    });
  } catch (error) {
    next(error);
  }
};

const getApplicationById = async (req, res, next) => {
  const id = req.params.id;

  // Wrap validation in try-catch
  try {
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        error: 'invalid_id',
        message: 'Invalid application identifier format'
      });
    }

    const application = await Application.findOne({ _id: id, userId: req.userId }).lean();

    if (!application) {
      return next(new NotFoundError('Application not found'));
    }

    res.json(application);
  } catch (error) {
    next(error);
  }
};

const createApplication = async (req, res, next) => {
  try {
    const { company, jobTitle, status, dateApplied } = req.body || {};

    // Validate required fields
    if (!company || typeof company !== 'string' || !company.trim()) {
      return res.status(400).json({
        error: 'validation_failed',
        message: 'Company name is required',
        issues: [{ field: 'company', message: 'Company name is required' }]
      });
    }

    if (!jobTitle || typeof jobTitle !== 'string' || !jobTitle.trim()) {
      return res.status(400).json({
        error: 'validation_failed',
        message: 'Job title is required',
        issues: [{ field: 'jobTitle', message: 'Job title is required' }]
      });
    }

    // Validate status against whitelist
    const allowedStatuses = ['Applied', 'Interviewed', 'Offer', 'Rejected'];
    if (!status || !allowedStatuses.includes(status)) {
      return res.status(400).json({
        error: 'validation_failed',
        message: 'Invalid status value',
        issues: [{ field: 'status', message: 'Status must be one of: Applied, Interviewed, Offer, Rejected' }]
      });
    }

    // Validate dateApplied
    if (!dateApplied) {
      return res.status(400).json({
        error: 'validation_failed',
        message: 'Date applied is required',
        issues: [{ field: 'dateApplied', message: 'Date applied is required' }]
      });
    }

    const appliedDate = new Date(dateApplied);
    if (Number.isNaN(appliedDate.getTime())) {
      return res.status(400).json({
        error: 'validation_failed',
        message: 'Invalid date format',
        issues: [{ field: 'dateApplied', message: 'Invalid date format' }]
      });
    }

    // Prevent future dates
    if (appliedDate > new Date()) {
      return res.status(400).json({
        error: 'validation_failed',
        message: 'Date applied cannot be in the future',
        issues: [{ field: 'dateApplied', message: 'Date applied cannot be in the future' }]
      });
    }

    // Create sanitized input object scoped to authenticated user
    const input = {
      userId: req.userId,
      company: company.trim(),
      jobTitle: jobTitle.trim(),
      status,
      dateApplied: appliedDate
    };

    const application = await Application.create(input);

    res.status(201).json({
      message: 'Application created successfully',
      data: application
    });
  } catch (error) {
    next(error);
  }
};

const updateApplication = async (req, res, next) => {
  const id = req.params.id;

  try {
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        error: 'invalid_id',
        message: 'Invalid application identifier format'
      });
    }

    // Check if application exists and belongs to the authenticated user
    const existing = await Application.findOne({ _id: id, userId: req.userId }).lean();
    if (!existing) {
      return next(new NotFoundError('Application not found'));
    }

    const body = req.body || {};
    const updates = {};

    if (body.company !== undefined) {
      if (typeof body.company !== 'string' || !body.company.trim()) {
        return res.status(400).json({
          error: 'validation_failed',
          message: 'Company name is required',
          issues: [{ field: 'company', message: 'Company name is required' }]
        });
      }
      updates.company = body.company.trim();
    }

    if (body.jobTitle !== undefined) {
      if (typeof body.jobTitle !== 'string' || !body.jobTitle.trim()) {
        return res.status(400).json({
          error: 'validation_failed',
          message: 'Job title is required',
          issues: [{ field: 'jobTitle', message: 'Job title is required' }]
        });
      }
      updates.jobTitle = body.jobTitle.trim();
    }

    // Validate status if provided
    if (body.status !== undefined) {
      const allowedStatuses = ['Applied', 'Interviewed', 'Offer', 'Rejected'];
      if (!allowedStatuses.includes(body.status)) {
        return res.status(400).json({
          error: 'validation_failed',
          message: 'Invalid status value',
          issues: [{ field: 'status', message: 'Status must be one of: Applied, Interviewed, Offer, Rejected' }]
        });
      }
      updates.status = body.status;
    }

    // Validate dateApplied if provided
    if (body.dateApplied !== undefined) {
      const appliedDate = new Date(body.dateApplied);
      if (Number.isNaN(appliedDate.getTime())) {
        return res.status(400).json({
          error: 'validation_failed',
          message: 'Invalid date format',
          issues: [{ field: 'dateApplied', message: 'Invalid date format' }]
        });
      }
      if (appliedDate > new Date()) {
        return res.status(400).json({
          error: 'validation_failed',
          message: 'Date applied cannot be in the future',
          issues: [{ field: 'dateApplied', message: 'Date applied cannot be in the future' }]
        });
      }
      updates.dateApplied = appliedDate;
    }

    const application = await Application.findOneAndUpdate(
      { _id: id, userId: req.userId },
      updates,
      {
        new: true,
        runValidators: true,
        context: 'query'
      }
    ).lean();

    if (!application) {
      return next(new NotFoundError('Application not found'));
    }

    res.json(application);
  } catch (error) {
    next(error);
  }
};

const deleteApplication = async (req, res, next) => {
  const id = req.params.id;

  try {
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        error: 'invalid_id',
        message: 'Invalid application identifier format'
      });
    }

    const application = await Application.findOneAndDelete({ _id: id, userId: req.userId });

    if (!application) {
      return next(new NotFoundError('Application not found'));
    }

    res.json({ message: 'Application deleted successfully' });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getApplications,
  createApplication,
  getApplicationById,
  updateApplication,
  deleteApplication
};
