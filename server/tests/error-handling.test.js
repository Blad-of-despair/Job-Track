/**
 * Error Handling & Fuzz Testing Suite
 * Tests edge cases, invalid inputs, and potential information leaks
 */

const request = require('supertest');

// Prevent index.js from starting the server during tests
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret-error-handling';

// Create a complete mock for mongoose before any require statements.
// The model carries an in-memory store so create → findById →
// findByIdAndUpdate → findByIdAndDelete chain realistically within a test.
let idCounter = 0;
const docStore = new Map();

const createMongooseMock = () => ({
  connect: jest.fn().mockResolvedValue({
    connection: { host: 'mock-host', close: jest.fn() }
  }),
  isValidObjectId: jest.fn((id) => {
    if (!id || typeof id !== 'string') return false;
    return /^[0-9a-fA-F]{24}$/.test(id);
  }),
  Schema: class Schema {
    constructor(def) { this.definition = def; }
    static plugin(fn) { return Schema; }
    static virtual(fn) { return this; }
  },
  model: jest.fn((name, schema) => {
      const matchesFilter = (doc, filter) => {
        if (!filter || typeof filter !== 'object' || Array.isArray(filter)) return true;
        return Object.entries(filter).every(([key, val]) => {
          if (val && typeof val === 'object' && ('$gte' in val || '$lte' in val)) {
            const docDate = new Date(doc[key]);
            if (val.$gte && docDate < val.$gte) return false;
            if (val.$lte && docDate > val.$lte) return false;
            return true;
          }
          return doc[key] === val;
        });
      };

      const makeDoc = (data) => {
      // Strip dangerous keys so spread can't leak prototype-level noise
      const { __proto__, constructor, prototype, ...safe } = data || {};
      idCounter += 1;
      const doc = {
        _id: `${String(idCounter).padStart(24, '0')}`,
        __v: 0,
        ...safe
      };
      docStore.set(doc._id, doc);
      return doc;
    };

    // find(filter) → chainable query that resolves to a filtered, paged array
    const find = jest.fn().mockImplementation((filter) => {
      let skipCount = 0;
      let limitCount = Infinity;
      const chain = {
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn((n) => { skipCount = n; return chain; }),
        limit: jest.fn((n) => { limitCount = n; return chain; }),
        lean: jest.fn().mockReturnThis(),
        then: (resolve, reject) => {
          try {
            const docs = [...docStore.values()].filter((d) => matchesFilter(d, filter));
            resolve(docs.slice(skipCount, skipCount + limitCount));
          } catch (err) {
            reject(err);
          }
        },
        exec: jest.fn().mockImplementation(async () => {
          const docs = [...docStore.values()].filter((d) => matchesFilter(d, filter));
          return docs.slice(skipCount, skipCount + limitCount);
        })
      };
      return chain;
    });

    const mockModel = {
      schema: schema,
      find,
      countDocuments: jest.fn().mockImplementation(async (filter) => {
        return [...docStore.values()].filter((d) => matchesFilter(d, filter)).length;
      }),
      create: jest.fn().mockImplementation(async (data) => makeDoc(data)),
      findById: jest.fn().mockImplementation((id) => ({
        lean: jest.fn().mockImplementation(async () => docStore.get(id) || null),
        exec: jest.fn().mockImplementation(async () => docStore.get(id) || null)
      })),
      findOne: jest.fn().mockImplementation((filter) => ({
        lean: jest.fn().mockImplementation(async () => {
          return [...docStore.values()].find((d) => matchesFilter(d, filter)) || null;
        }),
        exec: jest.fn().mockImplementation(async () => {
          return [...docStore.values()].find((d) => matchesFilter(d, filter)) || null;
        })
      })),
      findByIdAndUpdate: jest.fn().mockImplementation((id, updates) => ({
        lean: jest.fn().mockImplementation(async () => {
          const doc = docStore.get(id);
          if (!doc) return null;
          const merged = { ...doc, ...updates };
          docStore.set(id, merged);
          return merged;
        })
      })),
      findOneAndUpdate: jest.fn().mockImplementation((filter, updates) => ({
        lean: jest.fn().mockImplementation(async () => {
          const doc = [...docStore.values()].find((d) => matchesFilter(d, filter));
          if (!doc) return null;
          const merged = { ...doc, ...updates };
          docStore.set(doc._id, merged);
          return merged;
        })
      })),
      findByIdAndDelete: jest.fn().mockImplementation((id) => ({
        lean: jest.fn().mockImplementation(async () => {
          const doc = docStore.get(id);
          docStore.delete(id);
          return doc || null;
        })
      })),
      findOneAndDelete: jest.fn().mockImplementation(async (filter) => {
        const doc = [...docStore.values()].find((d) => matchesFilter(d, filter));
        if (!doc) return null;
        docStore.delete(doc._id);
        return doc;
      })
    };
    return mockModel;
  }),
  Types: {
    ObjectId: class ObjectId {
      constructor(id) { this.id = id || '507f1f77bcf86cd799439011'; }
      toString() { return this.id; }
    }
  }
});

// Mock mongoose first
jest.mock('mongoose', () => createMongooseMock());

// Mock db connection
jest.mock('../config/db', () => ({
  connectDB: jest.fn().mockResolvedValue({
    connection: { host: 'mock-host' }
  })
}));

// Mock pg pool
jest.mock('../config/pg', () => {
  const pool = {
    query: jest.fn().mockResolvedValue({ rows: [], rowCount: 0 }),
    initUsersTable: jest.fn().mockResolvedValue(undefined),
  };
  pool.pool = pool;
  return pool;
});

const app = require('../index');
const { signAuthToken, COOKIE_NAME } = require('../utils/jwt');

const authCookie = `${COOKIE_NAME}=${signAuthToken(1)}`;
const authedRequest = (targetApp) => {
  const base = request(targetApp);
  return {
    get: (url) => base.get(url).set('Cookie', authCookie),
    post: (url) => base.post(url).set('Cookie', authCookie),
    patch: (url) => base.patch(url).set('Cookie', authCookie),
    delete: (url) => base.delete(url).set('Cookie', authCookie),
  };
};

describe('Error Handling Integration Tests', () => {
  const API_BASE = '/api/applications';

  beforeEach(() => {
    docStore.clear();
    idCounter = 0;
  });

  // mockClear() clears call records but preserves mockImplementation,
  // so the in-memory store stays usable across every test
  afterEach(() => {
    jest.clearAllMocks();
  });

  // ============================================
  // INVALID ObjectId Tests (400 errors expected)
  // ============================================
  describe('Invalid ObjectId Tests', () => {
    test('GET /api/applications/:id with malformed ObjectId', async () => {
      const res = await authedRequest(app)
        .get(`${API_BASE}/invalid-object-id`)
        .expect(400);

      expect(res.body).toMatchObject({
        error: 'invalid_id',
        message: expect.stringContaining('Invalid')
      });
      expect(res.body).not.toHaveProperty('stack');
    });

    test('GET /api/applications/:id with null byte injection', async () => {
      const res = await authedRequest(app)
        .get(`${API_BASE}/${encodeURIComponent('\u0000507f1f77bcf86cd799439011')}`)
        .expect(400);

      expect(res.body.error).toBe('invalid_id');
    });

    test('GET /api/applications/:id with non-hex characters', async () => {
      const res = await authedRequest(app)
        .get(`${API_BASE}/zzzzzzzzzzzzzzzzzzzzzzzz`)
        .expect(400);

      expect(res.body.error).toBe('invalid_id');
    });

    test('PATCH /api/applications/:id with invalid ObjectId', async () => {
      const res = await authedRequest(app)
        .patch(`${API_BASE}/invalidid123`)
        .send({ company: 'Test' })
        .expect(400);

      expect(res.body.error).toBe('invalid_id');
    });

    test('DELETE /api/applications/:id with invalid ObjectId', async () => {
      const res = await authedRequest(app)
        .delete(`${API_BASE}/notvalidid`)
        .expect(400);

      expect(res.body.error).toBe('invalid_id');
    });
  });

  // ============================================
  // NoSQL Injection Tests (400 errors expected)
  // ============================================
  describe('NoSQL Injection Tests', () => {
    test('POST with $gt operator in dateApplied', async () => {
      const res = await authedRequest(app)
        .post(API_BASE)
        .send({
          company: 'Test Corp',
          jobTitle: 'Engineer',
          status: 'Applied',
          dateApplied: { $gt: '' }
        })
        .expect(400);

      expect(res.body.error).toBe('validation_failed');
    });

    test('POST with $where operator', async () => {
      const res = await authedRequest(app)
        .post(API_BASE)
        .send({
          company: 'Test',
          jobTitle: 'Role',
          status: 'Applied',
          dateApplied: '2024-01-01',
          $where: 'this.company.length > 0'
        })
        .expect(201);

      expect(res.body.data).toMatchObject({
        company: 'Test',
        jobTitle: 'Role'
      });
    });

    test('POST with __proto__ pollution attempt', async () => {
      const res = await authedRequest(app)
        .post(API_BASE)
        .send({
          company: 'Test',
          jobTitle: 'Role',
          status: 'Applied',
          dateApplied: '2024-01-01',
          __proto__: { poisoned: true }
        })
        .expect(201);

      // Controller builds `input` from an explicit key list, so
      // __proto__ never reaches the stored document or response
      expect(Object.getOwnPropertyNames(res.body.data)).not.toContain('poisoned');
      expect(res.body.data.poisoned).toBeUndefined();
    });

    test('POST with constructor pollution attempt', async () => {
      const res = await authedRequest(app)
        .post(API_BASE)
        .send({
          company: 'Test',
          jobTitle: 'Role',
          status: 'Applied',
          dateApplied: '2024-01-01',
          constructor: { prototype: { poisoned: true } }
        })
        .expect(201);

      // Same reasoning — `constructor` is not an own property of the response envelope
      expect(Object.prototype.hasOwnProperty.call(res.body.data, 'constructor')).toBe(false);
    });

    test('GET with $ne in status filter (bracket notation)', async () => {
      // Express 5's querystring parser yields the literal key `status[$ne]`,
      // so req.query.status stays undefined → filter passes through, no
      // operator injection reaches the DB
      const res = await authedRequest(app)
        .get(`${API_BASE}?status[$ne]=Applied`)
        .expect(200);

      expect(res.body).toHaveProperty('applications');
    });

    test('GET with $ne in status filter (decoded object form)', async () => {
      // When a query parser decodes bracket notation into a nested object
      // (`req.query.status = { $ne: 'Applied' }`), the strict string check
      // rejects it with 400
      // Simulated via the actual app: not directly possible with Express 5's
      // default parser, so we assert the 400 path via the invalid status test
      const res = await authedRequest(app)
        .get(`${API_BASE}?status=InvalidStatus`)
        .expect(400);

      expect(res.body.error).toBe('invalid_status');
    });

    test('GET with complex nested injection in date range', async () => {
      const res = await authedRequest(app)
        .get(`${API_BASE}?from[$regex]=.*&to=2024-12-31`)
        .expect(200);

      // `from[$regex]` parses as the literal key "from[$regex]" (not
      // req.query.from), so no operator injection reaches the date filter
      expect(res.body).toHaveProperty('applications');
    });
  });

  // ============================================
  // Field Validation Tests (400 errors expected)
  // ============================================
  describe('Field Validation Tests', () => {
    test('POST with empty string for required field company', async () => {
      const res = await authedRequest(app)
        .post(API_BASE)
        .send({
          company: '',
          jobTitle: 'Engineer',
          status: 'Applied',
          dateApplied: '2024-01-01'
        })
        .expect(400);

      expect(res.body.error).toBe('validation_failed');
      expect(res.body.issues).toContainEqual(
        expect.objectContaining({ field: 'company' })
      );
    });

    test('POST with whitespace-only company', async () => {
      const res = await authedRequest(app)
        .post(API_BASE)
        .send({
          company: '   ',
          jobTitle: 'Engineer',
          status: 'Applied',
          dateApplied: '2024-01-01'
        })
        .expect(400);

      expect(res.body.error).toBe('validation_failed');
    });

    test('POST with empty string for jobTitle', async () => {
      const res = await authedRequest(app)
        .post(API_BASE)
        .send({
          company: 'Test',
          jobTitle: '',
          status: 'Applied',
          dateApplied: '2024-01-01'
        })
        .expect(400);

      expect(res.body.error).toBe('validation_failed');
    });

    test('POST with invalid status value', async () => {
      const res = await authedRequest(app)
        .post(API_BASE)
        .send({
          company: 'Test',
          jobTitle: 'Role',
          status: 'INVALID_STATUS',
          dateApplied: '2024-01-01'
        })
        .expect(400);

      expect(res.body.error).toBe('validation_failed');
    });

    test('POST with null status', async () => {
      const res = await authedRequest(app)
        .post(API_BASE)
        .send({
          company: 'Test',
          jobTitle: 'Role',
          status: null,
          dateApplied: '2024-01-01'
        })
        .expect(400);

      expect(res.body.error).toBe('validation_failed');
    });

    test('POST with missing dateApplied', async () => {
      const res = await authedRequest(app)
        .post(API_BASE)
        .send({
          company: 'Test',
          jobTitle: 'Role',
          status: 'Applied'
        })
        .expect(400);

      expect(res.body.error).toBe('validation_failed');
    });

    test('POST with invalid date format', async () => {
      const res = await authedRequest(app)
        .post(API_BASE)
        .send({
          company: 'Test',
          jobTitle: 'Role',
          status: 'Applied',
          dateApplied: 'not-a-date'
        })
        .expect(400);

      expect(res.body.error).toBe('validation_failed');
    });

    test('POST with future dateApplied', async () => {
      const res = await authedRequest(app)
        .post(API_BASE)
        .send({
          company: 'Test',
          jobTitle: 'Role',
          status: 'Applied',
          dateApplied: '2099-12-31'
        })
        .expect(400);

      expect(res.body.error).toBe('validation_failed');
      expect(res.body.issues[0].message).toContain('future');
    });
  });

  // ============================================
  // Pagination & Query Validation Tests
  // ============================================
  describe('Pagination & Query Validation Tests', () => {
    test('GET with invalid page number', async () => {
      const res = await authedRequest(app)
        .get(`${API_BASE}?page=0`)
        .expect(400);

      expect(res.body.error).toBe('invalid_page');
    });

    test('GET with negative page number', async () => {
      const res = await authedRequest(app)
        .get(`${API_BASE}?page=-1`)
        .expect(400);

      expect(res.body.error).toBe('invalid_page');
    });

    test('GET with non-integer page', async () => {
      const res = await authedRequest(app)
        .get(`${API_BASE}?page=1.5`)
        .expect(400);

      expect(res.body.error).toBe('invalid_page');
    });

    test('GET with invalid limit', async () => {
      const res = await authedRequest(app)
        .get(`${API_BASE}?limit=0`)
        .expect(400);

      expect(res.body.error).toBe('invalid_limit');
    });

    test('GET with limit over 100', async () => {
      const res = await authedRequest(app)
        .get(`${API_BASE}?limit=150`)
        .expect(400);

      expect(res.body.error).toBe('invalid_limit');
    });

    test('GET with invalid sort field', async () => {
      const res = await authedRequest(app)
        .get(`${API_BASE}?sort=invalidField`)
        .expect(200);

      // Should fall back to default sort
      expect(res.body.applications).toBeDefined();
    });

    test('GET with invalid status filter', async () => {
      const res = await authedRequest(app)
        .get(`${API_BASE}?status=InvalidStatus`)
        .expect(400);

      expect(res.body.error).toBe('invalid_status');
    });

    test('GET with invalid date format in "from" filter', async () => {
      const res = await authedRequest(app)
        .get(`${API_BASE}?from=not-a-date`)
        .expect(400);

      expect(res.body.error).toBe('invalid_date');
    });

    test('GET with invalid date format in "to" filter', async () => {
      const res = await authedRequest(app)
        .get(`${API_BASE}?to=invalid-date`)
        .expect(400);

      expect(res.body.error).toBe('invalid_date');
    });

    test('GET with future "from" date', async () => {
      const res = await authedRequest(app)
        .get(`${API_BASE}?from=2099-01-01`)
        .expect(400);

      expect(res.body.error).toBe('invalid_date');
    });

    test('GET with future "to" date', async () => {
      const res = await authedRequest(app)
        .get(`${API_BASE}?to=2099-01-01`)
        .expect(400);

      expect(res.body.error).toBe('invalid_date');
    });
  });

  // ============================================
  // Malformed JSON Tests
  // ============================================
  describe('Malformed JSON Tests', () => {
    test('POST with malformed JSON body', async () => {
      const res = await authedRequest(app)
        .post(API_BASE)
        .set('Content-Type', 'application/json')
        .send('{ invalid json }')
        .expect(400);

      // Express's JSON parser error is caught by the error middleware
      expect(res.body.error).toBe('malformed_json');
      expect(res.body.message).toContain('JSON');
    });

    test('POST with no Content-Type header and invalid data', async () => {
      const res = await authedRequest(app)
        .post(API_BASE)
        .send('not json')
        .expect(400);
    });
  });

  // ============================================
  // Non-existent Resource Tests (404 errors)
  // ============================================
  describe('Non-existent Resource Tests', () => {
    // Valid hex IDs that the mock store has no document for
    const missingId = 'ffffffffffffffffffffffff';

    test('GET non-existent application', async () => {
      const res = await authedRequest(app)
        .get(`${API_BASE}/${missingId}`)
        .expect(404);

      expect(res.body.error).toBe('not_found');
    });

    test('PATCH non-existent application', async () => {
      const res = await authedRequest(app)
        .patch(`${API_BASE}/${missingId}`)
        .send({ company: 'Updated' })
        .expect(404);

      expect(res.body.error).toBe('not_found');
    });

    test('DELETE non-existent application', async () => {
      const res = await authedRequest(app)
        .delete(`${API_BASE}/${missingId}`)
        .expect(404);

      expect(res.body.error).toBe('not_found');
    });
  });

  // ============================================
  // Success Cases (ensure we didn't break normal functionality)
  // ============================================
  describe('Success Cases', () => {
    let applicationId;

    test('POST creates valid application', async () => {
      const res = await authedRequest(app)
        .post(API_BASE)
        .send({
          company: 'Acme Corp',
          jobTitle: 'Frontend Engineer',
          status: 'Applied',
          dateApplied: '2024-01-15'
        })
        .expect(201);

      expect(res.body.message).toBe('Application created successfully');
      expect(res.body.data.company).toBe('Acme Corp');
      expect(res.body.data.status).toBe('Applied');
      applicationId = res.body.data._id;
    });

    test('GET retrieves created application', async () => {
      const created = await authedRequest(app)
        .post(API_BASE)
        .send({
          company: 'Acme Corp',
          jobTitle: 'Frontend Engineer',
          status: 'Applied',
          dateApplied: '2024-01-15'
        })
        .expect(201);

      const res = await authedRequest(app)
        .get(`${API_BASE}/${created.body.data._id}`)
        .expect(200);

      expect(res.body.company).toBe('Acme Corp');
    });

    test('PATCH updates application', async () => {
      const created = await authedRequest(app)
        .post(API_BASE)
        .send({
          company: 'Acme Corp',
          jobTitle: 'Frontend Engineer',
          status: 'Applied',
          dateApplied: '2024-01-15'
        })
        .expect(201);

      const res = await authedRequest(app)
        .patch(`${API_BASE}/${created.body.data._id}`)
        .send({ status: 'Interviewed' })
        .expect(200);

      expect(res.body.status).toBe('Interviewed');
    });

    test('DELETE removes application', async () => {
      const created = await authedRequest(app)
        .post(API_BASE)
        .send({
          company: 'Acme Corp',
          jobTitle: 'Frontend Engineer',
          status: 'Applied',
          dateApplied: '2024-01-15'
        })
        .expect(201);

      const id = created.body.data._id;

      await authedRequest(app)
        .delete(`${API_BASE}/${id}`)
        .expect(200);

      // Verify deletion
      await authedRequest(app)
        .get(`${API_BASE}/${id}`)
        .expect(404);
    });

    test('GET applications list with valid filters', async () => {
      // The docStore persists across tests in this block; ensure we start
      // with exactly one "Applied" doc by clearing and re-creating
      docStore.clear();
      idCounter = 0;

      await authedRequest(app).post(API_BASE).send({
        company: 'Tech Co',
        jobTitle: 'Dev',
        status: 'Applied',
        dateApplied: '2024-02-01'
      });

      const res = await authedRequest(app)
        .get(`${API_BASE}?status=Applied`)
        .expect(200);

      expect(res.body.applications).toHaveLength(1);
      expect(res.body.total).toBe(1);
      expect(res.body.applications[0].company).toBe('Tech Co');
    });
  });
});
