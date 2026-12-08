/**
 * Authentication & User-Scoped Authorization Integration Tests
 */

const request = require('supertest');
const jwt = require('jsonwebtoken');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret-for-auth-suite-only';

// In-memory PostgreSQL users store
let nextUserId = 1;
const userRows = [];

const mockPool = {
  query: jest.fn(async (sql, params = []) => {
    const normalizedSql = sql.replace(/\s+/g, ' ').trim();

    if (/^CREATE TABLE IF NOT EXISTS users/i.test(normalizedSql)) {
      return { rows: [], rowCount: 0 };
    }

    if (/^SELECT id FROM users WHERE email = \$1$/i.test(normalizedSql)) {
      const found = userRows.find((u) => u.email === params[0]);
      return { rows: found ? [{ id: found.id }] : [], rowCount: found ? 1 : 0 };
    }

    if (/^INSERT INTO users \(name, email, password_hash\) VALUES \(\$1, \$2, \$3\) RETURNING id, name, email$/i.test(normalizedSql)) {
      const [name, email, password_hash] = params;
      if (userRows.some((u) => u.email === email)) {
        const err = new Error('duplicate key value violates unique constraint');
        err.code = '23505';
        throw err;
      }
      const row = {
        id: nextUserId++,
        name,
        email,
        password_hash,
        created_at: new Date(),
      };
      userRows.push(row);
      return {
        rows: [{ id: row.id, name: row.name, email: row.email }],
        rowCount: 1,
      };
    }

    if (/^SELECT id, name, email, password_hash FROM users WHERE email = \$1$/i.test(normalizedSql)) {
      const found = userRows.find((u) => u.email === params[0]);
      return { rows: found ? [found] : [], rowCount: found ? 1 : 0 };
    }

    if (/^SELECT id, name, email FROM users WHERE id = \$1$/i.test(normalizedSql)) {
      const found = userRows.find((u) => u.id === Number(params[0]));
      return {
        rows: found ? [{ id: found.id, name: found.name, email: found.email }] : [],
        rowCount: found ? 1 : 0,
      };
    }

    throw new Error(`Unexpected SQL query in mockPool: ${normalizedSql}`);
  }),
  initUsersTable: jest.fn().mockResolvedValue(undefined),
};
mockPool.pool = mockPool;

// In-memory Mongoose applications store
let idCounter = 0;
const docStore = new Map();

const matchesFilter = (doc, filter) => {
  if (!filter || typeof filter !== 'object' || Array.isArray(filter)) return true;
  for (const [key, val] of Object.entries(filter)) {
    if (key === '$or' && Array.isArray(val)) {
      if (!val.some((sub) => matchesFilter(doc, sub))) return false;
      continue;
    }
    if (val && typeof val === 'object' && !(val instanceof Date) && !Array.isArray(val)) {
      if ('$regex' in val) {
        const re = new RegExp(val.$regex, val.$options || '');
        if (!re.test(String(doc[key] ?? ''))) return false;
        continue;
      }
      if ('$gte' in val || '$lte' in val) {
        const docTime = new Date(doc[key]).getTime();
        if ('$gte' in val && docTime < new Date(val.$gte).getTime()) return false;
        if ('$lte' in val && docTime > new Date(val.$lte).getTime()) return false;
        continue;
      }
    }
    if (doc[key] !== val) return false;
  }
  return true;
};

const createMongooseMock = () => ({
  connect: jest.fn().mockResolvedValue({
    connection: { host: 'mock-host', close: jest.fn() },
  }),
  isValidObjectId: jest.fn((id) => {
    if (!id || typeof id !== 'string') return false;
    return /^[0-9a-fA-F]{24}$/.test(id);
  }),
  Schema: class Schema {
    constructor(def) { this.definition = def; }
  },
  model: jest.fn((name, schema) => {
    const makeDoc = (data) => {
      idCounter += 1;
      const doc = {
        _id: `${String(idCounter).padStart(24, '0')}`,
        __v: 0,
        ...data,
      };
      docStore.set(doc._id, doc);
      return doc;
    };

    const find = jest.fn().mockImplementation((filter) => {
      let skipCount = 0;
      let limitCount = Infinity;
      let sortSpec = null;
      const chain = {
        sort: jest.fn((spec) => { sortSpec = spec; return chain; }),
        skip: jest.fn((n) => { skipCount = n; return chain; }),
        limit: jest.fn((n) => { limitCount = n; return chain; }),
        lean: jest.fn().mockReturnThis(),
        then: (resolve, reject) => {
          try {
            const docs = [...docStore.values()].filter((d) => matchesFilter(d, filter));
            if (sortSpec && typeof sortSpec === 'object') {
              const entries = Object.entries(sortSpec);
              docs.sort((a, b) => {
                for (const [field, dir] of entries) {
                  const av = field === 'dateApplied' ? new Date(a[field]).getTime() : String(a[field] ?? '');
                  const bv = field === 'dateApplied' ? new Date(b[field]).getTime() : String(b[field] ?? '');
                  if (av < bv) return dir < 0 ? 1 : -1;
                  if (av > bv) return dir < 0 ? -1 : 1;
                }
                return 0;
              });
            }
            resolve(docs.slice(skipCount, skipCount + limitCount));
          } catch (err) {
            reject(err);
          }
        },
      };
      return chain;
    });

    return {
      schema,
      find,
      countDocuments: jest.fn().mockImplementation(async (filter) => {
        return [...docStore.values()].filter((d) => matchesFilter(d, filter)).length;
      }),
      create: jest.fn().mockImplementation(async (data) => makeDoc(data)),
      findOne: jest.fn().mockImplementation((filter) => ({
        lean: jest.fn().mockImplementation(async () => {
          return [...docStore.values()].find((d) => matchesFilter(d, filter)) || null;
        }),
      })),
      findOneAndUpdate: jest.fn().mockImplementation((filter, updates) => ({
        lean: jest.fn().mockImplementation(async () => {
          const doc = [...docStore.values()].find((d) => matchesFilter(d, filter));
          if (!doc) return null;
          const merged = { ...doc, ...updates };
          docStore.set(doc._id, merged);
          return merged;
        }),
      })),
      findOneAndDelete: jest.fn().mockImplementation(async (filter) => {
        const doc = [...docStore.values()].find((d) => matchesFilter(d, filter));
        if (!doc) return null;
        docStore.delete(doc._id);
        return doc;
      }),
    };
  }),
});

jest.mock('mongoose', () => createMongooseMock());
jest.mock('../config/db', () => ({
  connectDB: jest.fn().mockResolvedValue({ connection: { host: 'mock-host' } }),
}));
jest.mock('../config/pg', () => mockPool);

const app = require('../index');

describe('Authentication & User-Scoped Authorization', () => {
  beforeEach(() => {
    userRows.length = 0;
    nextUserId = 1;
    docStore.clear();
    idCounter = 0;
    mockPool.query.mockClear();
  });

  describe('POST /api/auth/signup', () => {
    test('rejects invalid input with 400', async () => {
      const res = await request(app)
        .post('/api/auth/signup')
        .send({ name: '', email: 'bad-email', password: 'short' })
        .expect(400);

      expect(res.body.error).toBe('validation_failed');
      expect(res.body.issues).toHaveLength(3);
    });

    test('creates user with hashed password, sets httpOnly cookie, and omits password_hash', async () => {
      const res = await request(app)
        .post('/api/auth/signup')
        .send({
          name: 'Alex Rivera',
          email: 'Alex@Example.com',
          password: 'password123',
        })
        .expect(201);

      expect(res.body).toEqual({
        id: 1,
        name: 'Alex Rivera',
        email: 'alex@example.com',
      });
      expect(res.body).not.toHaveProperty('password_hash');

      const cookies = res.headers['set-cookie'];
      expect(cookies).toBeDefined();
      expect(cookies[0]).toMatch(/token=/);
      expect(cookies[0]).toMatch(/HttpOnly/i);

      // Verify password stored in DB is bcrypt hashed, not plaintext
      expect(userRows[0].password_hash).not.toBe('password123');
      expect(userRows[0].password_hash).toMatch(/^\$2[aby]\$/);
    });

    test('rejects duplicate email with 409', async () => {
      await request(app)
        .post('/api/auth/signup')
        .send({ name: 'Alex', email: 'alex@example.com', password: 'password123' })
        .expect(201);

      const dup = await request(app)
        .post('/api/auth/signup')
        .send({ name: 'Alex 2', email: 'ALEX@example.com', password: 'password456' })
        .expect(409);

      expect(dup.body.error).toBe('email_exists');
    });
  });

  describe('POST /api/auth/signin, GET /api/auth/me, POST /api/auth/signout', () => {
    test('full auth lifecycle with httpOnly cookie', async () => {
      const agent = request.agent(app);

      // Unauthenticated /me returns 401
      await agent.get('/api/auth/me').expect(401);

      // Sign up
      await agent
        .post('/api/auth/signup')
        .send({ name: 'Jordan Lee', email: 'jordan@example.com', password: 'password123' })
        .expect(201);

      // Authenticated /me returns current user
      const meRes = await agent.get('/api/auth/me').expect(200);
      expect(meRes.body).toEqual({
        id: 1,
        name: 'Jordan Lee',
        email: 'jordan@example.com',
      });

      // Sign out clears session
      await agent.post('/api/auth/signout').expect(200);
      await agent.get('/api/auth/me').expect(401);

      // Wrong password returns 401
      await agent
        .post('/api/auth/signin')
        .send({ email: 'jordan@example.com', password: 'wrongpassword' })
        .expect(401);

      // Correct credentials sign back in
      const signinRes = await agent
        .post('/api/auth/signin')
        .send({ email: 'JORDAN@example.com', password: 'password123' })
        .expect(200);

      expect(signinRes.body).toEqual({
        id: 1,
        name: 'Jordan Lee',
        email: 'jordan@example.com',
      });

      const meAfterSignin = await agent.get('/api/auth/me').expect(200);
      expect(meAfterSignin.body.email).toBe('jordan@example.com');
    });

    test('rejects tampered JWT cookie on /api/auth/me', async () => {
      await request(app)
        .get('/api/auth/me')
        .set('Cookie', 'token=not.a.valid.jwt')
        .expect(401);
    });

    test('rejects expired JWT cookie on /api/auth/me', async () => {
      const expiredToken = jwt.sign({ userId: 1 }, process.env.JWT_SECRET, {
        expiresIn: '-1s',
      });
      await request(app)
        .get('/api/auth/me')
        .set('Cookie', `token=${expiredToken}`)
        .expect(401);
    });
  });

  describe('Protected & User-Scoped /api/applications routes', () => {
    test('rejects unauthenticated requests with 401', async () => {
      await request(app).get('/api/applications').expect(401);
      await request(app)
        .post('/api/applications')
        .send({ company: 'Acme', jobTitle: 'Dev', status: 'Applied', dateApplied: '2025-01-01' })
        .expect(401);
      await request(app).get('/api/applications/507f1f77bcf86cd799439011').expect(401);
      await request(app).patch('/api/applications/507f1f77bcf86cd799439011').send({ status: 'Offer' }).expect(401);
      await request(app).delete('/api/applications/507f1f77bcf86cd799439011').expect(401);
    });

    test('isolates applications strictly per authenticated user', async () => {
      const userA = request.agent(app);
      const userB = request.agent(app);

      await userA
        .post('/api/auth/signup')
        .send({ name: 'Alice', email: 'alice@example.com', password: 'password123' })
        .expect(201);

      await userB
        .post('/api/auth/signup')
        .send({ name: 'Bob', email: 'bob@example.com', password: 'password123' })
        .expect(201);

      // User A creates an application (even attempting to forge userId: 2)
      const createRes = await userA
        .post('/api/applications')
        .send({
          userId: 2,
          company: 'Northwind',
          jobTitle: 'Staff Engineer',
          status: 'Applied',
          dateApplied: '2025-02-10',
        })
        .expect(201);

      const appId = createRes.body.data._id;
      expect(createRes.body.data.userId).toBe(1);

      // User A sees their application
      const listA = await userA.get('/api/applications').expect(200);
      expect(listA.body.total).toBe(1);
      expect(listA.body.applications[0].company).toBe('Northwind');

      // User B sees 0 applications and cannot read, update, or delete User A's record
      const listB = await userB.get('/api/applications').expect(200);
      expect(listB.body.total).toBe(0);
      expect(listB.body.applications).toEqual([]);

      await userB.get(`/api/applications/${appId}`).expect(404);
      await userB.patch(`/api/applications/${appId}`).send({ status: 'Offer' }).expect(404);
      await userB.delete(`/api/applications/${appId}`).expect(404);

      // User A cannot reassign userId via PATCH
      const patchRes = await userA
        .patch(`/api/applications/${appId}`)
        .send({ userId: 2, status: 'Interviewed' })
        .expect(200);
      expect(patchRes.body.userId).toBe(1);
      expect(patchRes.body.status).toBe('Interviewed');

      // User A can delete their own application
      await userA.delete(`/api/applications/${appId}`).expect(200);
      await userA.get(`/api/applications/${appId}`).expect(404);
    });

    test('blocks untrusted cross-origin mutating requests without X-Requested-With', async () => {
      const agent = request.agent(app);
      await agent
        .post('/api/auth/signup')
        .send({ name: 'Alice', email: 'alice@example.com', password: 'password123' })
        .expect(201);

      await agent
        .post('/api/applications')
        .set('Origin', 'https://evil.example.com')
        .send({
          company: 'Northwind',
          jobTitle: 'Engineer',
          status: 'Applied',
          dateApplied: '2025-02-10',
        })
        .expect(403);
    });

    test('query filter, NoSQL operator rejection, date range, and sort accuracy', async () => {
      const agent = request.agent(app);
      await agent
        .post('/api/auth/signup')
        .send({ name: 'Filter User', email: 'filter@example.com', password: 'password123' })
        .expect(201);

      const seeds = [
        { company: 'Acme Corp', jobTitle: 'Backend Dev', status: 'Applied', dateApplied: '2025-01-10' },
        { company: 'Beta Labs', jobTitle: 'Frontend Dev', status: 'Interviewed', dateApplied: '2025-02-15' },
        { company: 'acme studio', jobTitle: 'Fullstack Dev', status: 'Offer', dateApplied: '2025-03-20' },
        { company: 'Delta Inc', jobTitle: 'QA Engineer', status: 'Rejected', dateApplied: '2025-04-05' },
      ];

      for (const item of seeds) {
        await agent.post('/api/applications').send(item).expect(201);
      }

      // 1. NoSQL operator shape in query parameter is either rejected (400) or ignored (never executes $ne)
      const nosqlRes = await agent.get('/api/applications?status[$ne]=Applied');
      expect([200, 400]).toContain(nosqlRes.status);
      if (nosqlRes.status === 200) {
        expect(nosqlRes.body.total).toBe(4);
      }

      // 2. Case-insensitive search
      const searchRes = await agent.get('/api/applications?search=acme&sort=dateApplied').expect(200);
      expect(searchRes.body.applications.map((a) => a.company)).toEqual(['Acme Corp', 'acme studio']);

      // 3. Date range (from/to)
      const rangeRes = await agent
        .get('/api/applications?from=2025-02-01&to=2025-03-31&sort=dateApplied')
        .expect(200);
      expect(rangeRes.body.applications.map((a) => a.company)).toEqual(['Beta Labs', 'acme studio']);

      // 4. Sort direction (-dateApplied descending)
      const sortDescRes = await agent.get('/api/applications?sort=-dateApplied').expect(200);
      expect(sortDescRes.body.applications.map((a) => a.company)).toEqual([
        'Delta Inc',
        'acme studio',
        'Beta Labs',
        'Acme Corp',
      ]);
    });

    test('rate limiter returns 429 on 21st rapid POST /api/auth/signin request', async () => {
      const testIp = '10.0.0.99';
      for (let i = 1; i <= 20; i++) {
        await request(app)
          .post('/api/auth/signin')
          .set('X-Forwarded-For', testIp)
          .send({ email: 'nobody@example.com', password: 'wrongpassword' })
          .expect(401);
      }

      const res21 = await request(app)
        .post('/api/auth/signin')
        .set('X-Forwarded-For', testIp)
        .send({ email: 'nobody@example.com', password: 'wrongpassword' })
        .expect(429);

      expect(res21.body.error).toBe('rate_limited');
    });
  });
});
