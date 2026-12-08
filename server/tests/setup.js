/**
 * Test setup - shared mocks for mongoose and db connection
 * (used by tests/setup.js if referenced via jest setupFilesAfterEach;
 *  the main suite in error-handling.test.js defines its own inline mocks)
 */

// Complete mock of mongoose with Schema support and in-memory store
let idCounter = 0;
const docStore = new Map();

const mockMongoose = {
  connect: jest.fn().mockResolvedValue({
    connection: { host: 'mock-host' }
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
  model: jest.fn((modelName, schema) => {
    const makeDoc = (data) => {
      idCounter += 1;
      const doc = {
        _id: `mockid${idCounter.toString(16).padStart(24, '0')}`,
        __v: 0,
        ...data
      };
      docStore.set(doc._id, doc);
      return doc;
    };

    const find = jest.fn().mockImplementation((filter) => {
      let skipCount = 0;
      let limitCount = Infinity;
      const chain = {
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn((n) => { skipCount = n; return chain; }),
        limit: jest.fn((n) => { limitCount = n; return chain; }),
        lean: jest.fn().mockReturnThis(),
        exec: jest.fn().mockImplementation(async () => {
          let docs = [...docStore.values()];
          if (filter && typeof filter === 'object' && !Array.isArray(filter)) {
            for (const [key, val] of Object.entries(filter)) {
              docs = docs.filter((d) => d[key] === val);
            }
          }
          return docs.slice(skipCount, skipCount + limitCount);
        })
      };
      return chain;
    });

    return {
      find,
      countDocuments: jest.fn().mockImplementation(async (filter) => {
        let docs = [...docStore.values()];
        if (filter && typeof filter === 'object' && !Array.isArray(filter)) {
          for (const [key, val] of Object.entries(filter)) {
            docs = docs.filter((d) => d[key] === val);
          }
        }
        return docs.length;
      }),
      create: jest.fn().mockImplementation(async (data) => makeDoc(data)),
      findById: jest.fn().mockImplementation((id) => ({
        lean: jest.fn().mockImplementation(async () => docStore.get(id) || null),
        exec: jest.fn().mockImplementation(async () => docStore.get(id) || null)
      })),
      findOne: jest.fn().mockImplementation((filter) => ({
        lean: jest.fn().mockImplementation(async () => {
          return [...docStore.values()].find((doc) =>
            Object.entries(filter || {}).every(([k, v]) => doc[k] === v)
          ) || null;
        }),
        exec: jest.fn().mockImplementation(async () => {
          return [...docStore.values()].find((doc) =>
            Object.entries(filter || {}).every(([k, v]) => doc[k] === v)
          ) || null;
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
          const doc = [...docStore.values()].find((d) =>
            Object.entries(filter || {}).every(([k, v]) => d[k] === v)
          );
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
        const doc = [...docStore.values()].find((d) =>
          Object.entries(filter || {}).every(([k, v]) => d[k] === v)
        );
        if (!doc) return null;
        docStore.delete(doc._id);
        return doc;
      }),
      schema
    };
  }),
  Types: {
    ObjectId: class ObjectId {
      constructor(id) { this.id = id || '507f1f77bcf86cd799439011'; }
      toString() { return this.id; }
      static isValid(id) { return typeof id === 'string' && /^[0-9a-fA-F]{24}$/.test(id); }
    }
  }
};

// Mock mongoose before requiring other modules
jest.mock('mongoose', () => mockMongoose);

// Mock db connection
jest.mock('../config/db', () => ({
  connectDB: jest.fn().mockResolvedValue({
    connection: { host: 'mock-host' }
  })
}));

module.exports = { mockMongoose, docStore, resetStore: () => { docStore.clear(); idCounter = 0; } };
