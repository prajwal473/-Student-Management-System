require('dotenv').config();

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

const { app, createApp } = require('../server');
const connectDB = require('../config/db');
const { getJwtConfig } = require('../config/jwt');
const Student = require('../models/Student');
const User = require('../models/User');

describe('Student Management REST API (B3)', () => {
  let server;
  let baseUrl;
  let authToken;
  const createdIds = [];
  const createdUserIds = [];
  const runId = Date.now();

  const requestJson = async (path, options = {}) => {
    const { auth = true, headers = {}, ...fetchOptions } = options;
    const requestHeaders = {
      'Content-Type': 'application/json',
      ...headers,
    };

    if (auth && authToken && !requestHeaders.Authorization) {
      requestHeaders.Authorization = `Bearer ${authToken}`;
    }

    const response = await fetch(`${baseUrl}${path}`, {
      ...fetchOptions,
      headers: requestHeaders,
    });
    const body = await response.json();
    return { status: response.status, body };
  };

  before(async () => {
    assert.ok(process.env.MONGO_URI, 'MONGO_URI must be set in .env to run integration tests');
    getJwtConfig();

    connectDB.configureDnsForPlatform();
    await mongoose.connect(process.env.MONGO_URI, {
      dbName: 'student_management_test',
      serverSelectionTimeoutMS: 10000,
    });
    await Promise.all([Student.init(), User.init()]);

    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });

    // Seed an authenticated test user so B3/B4 regression tests exercise protected routes
    const authRes = await requestJson('/api/auth/register', {
      auth: false,
      method: 'POST',
      body: JSON.stringify({
        name: `Test Runner ${runId}`,
        email: `runner.${runId}@example.com`,
        password: 'RunnerPassword123',
      }),
    });
    assert.equal(authRes.status, 201);
    authToken = authRes.body.token;
    createdUserIds.push(authRes.body.user._id);
  });

  after(async () => {
    try {
      if (mongoose.connection.readyState === 1) {
        if (createdIds.length > 0) {
          await Student.deleteMany({ _id: { $in: createdIds } });
        }
        if (createdUserIds.length > 0) {
          await User.deleteMany({ _id: { $in: createdUserIds } });
        }
      }
    } finally {
      if (server) {
        await new Promise((resolve) => server.close(resolve));
      }
      if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
      }
    }
  });

  it('GET /health preserves B1 health check endpoint without authentication', async () => {
    const { status, body } = await requestJson('/health', { auth: false });
    assert.equal(status, 200);
    assert.deepEqual(body, { status: 'ok' });
  });

  it('POST /api/students creates a student with valid payload and returns 201', async () => {
    const { status, body } = await requestJson('/api/students', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Alice Johnson',
        rollNumber: `ROLL_${runId}_1`,
        email: `Alice.${runId}@Example.com`,
        marks: [
          { subject: 'Mathematics', score: 92 },
          { subject: 'Physics', score: 85 },
        ],
      }),
    });

    assert.equal(status, 201);
    assert.ok(body._id);
    createdIds.push(body._id);

    assert.equal(body.name, 'Alice Johnson');
    assert.equal(body.rollNumber, `ROLL_${runId}_1`);
    assert.equal(body.email, `alice.${runId}@example.com`);
    assert.equal(body.isActive, true);
    assert.equal(body.marks.length, 2);
    assert.ok(body.enrolledAt);
    assert.ok(body.createdAt);
    assert.ok(body.updatedAt);
  });

  it('POST /api/students rejects empty body, missing name, invalid email, and negative marks', async () => {
    const emptyRes = await requestJson('/api/students', {
      method: 'POST',
      body: JSON.stringify({}),
    });
    assert.equal(emptyRes.status, 400);
    assert.equal(emptyRes.body.status, 'error');

    const missingNameRes = await requestJson('/api/students', {
      method: 'POST',
      body: JSON.stringify({
        rollNumber: `ROLL_${runId}_NONAME`,
        email: `noname.${runId}@example.com`,
      }),
    });
    assert.equal(missingNameRes.status, 400);
    assert.equal(missingNameRes.body.status, 'error');

    const badEmailRes = await requestJson('/api/students', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Bad Email',
        rollNumber: `ROLL_${runId}_BADEMAIL`,
        email: 'not-an-email',
      }),
    });
    assert.equal(badEmailRes.status, 400);
    assert.equal(badEmailRes.body.status, 'error');

    const negMarksRes = await requestJson('/api/students', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Negative Marks',
        rollNumber: `ROLL_${runId}_NEGMARKS`,
        email: `neg.${runId}@example.com`,
        marks: [{ subject: 'Chemistry', score: -10 }],
      }),
    });
    assert.equal(negMarksRes.status, 400);
    assert.equal(negMarksRes.body.status, 'error');

    const badMarksStructureRes = await requestJson('/api/students', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Bad Marks Structure',
        marks: 'not-an-array',
      }),
    });
    assert.equal(badMarksStructureRes.status, 400);
  });

  it('POST /api/students rejects duplicate rollNumber and duplicate email with 409', async () => {
    const dupRollRes = await requestJson('/api/students', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Duplicate Roll',
        rollNumber: `ROLL_${runId}_1`,
        email: `unique.email.${runId}@example.com`,
      }),
    });
    if (dupRollRes.body?._id) createdIds.push(dupRollRes.body._id);
    assert.equal(dupRollRes.status, 409);
    assert.equal(dupRollRes.body.status, 'error');

    const dupEmailRes = await requestJson('/api/students', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Duplicate Email',
        rollNumber: `ROLL_${runId}_UNIQUE`,
        email: `alice.${runId}@example.com`,
      }),
    });
    if (dupEmailRes.body?._id) createdIds.push(dupEmailRes.body._id);
    assert.equal(dupEmailRes.status, 409);
    assert.equal(dupEmailRes.body.status, 'error');
  });

  it('GET /api/students retrieves paginated response containing created students', async () => {
    const { status, body } = await requestJson('/api/students');
    assert.equal(status, 200);
    assert.equal(body.status, 'success');
    assert.ok(Array.isArray(body.data));
    assert.ok(body.pagination);
    const found = body.data.find((s) => s._id === createdIds[0]);
    assert.ok(found, 'Expected created student in GET /api/students data array');
  });

  it('GET /api/students/:id retrieves a student, rejects invalid ObjectId (400), and handles missing student (404)', async () => {
    const validRes = await requestJson(`/api/students/${createdIds[0]}`);
    assert.equal(validRes.status, 200);
    assert.equal(validRes.body._id, createdIds[0]);
    assert.equal(validRes.body.name, 'Alice Johnson');

    const invalidIdRes = await requestJson('/api/students/invalid-id-123');
    assert.equal(invalidIdRes.status, 400);
    assert.equal(invalidIdRes.body.status, 'error');

    const nonExistentId = new mongoose.Types.ObjectId().toString();
    const notFoundRes = await requestJson(`/api/students/${nonExistentId}`);
    assert.equal(notFoundRes.status, 404);
    assert.equal(notFoundRes.body.status, 'error');
  });

  it('PUT /api/students/:id performs full update, requires complete fields, and validates input', async () => {
    const incompletePutRes = await requestJson(`/api/students/${createdIds[0]}`, {
      method: 'PUT',
      body: JSON.stringify({ name: 'Incomplete PUT' }),
    });
    assert.equal(incompletePutRes.status, 400);

    const putRes = await requestJson(`/api/students/${createdIds[0]}`, {
      method: 'PUT',
      body: JSON.stringify({
        name: 'Alice Updated',
        rollNumber: `ROLL_${runId}_1_UPDATED`,
        email: `alice.updated.${runId}@example.com`,
        marks: [{ subject: 'Biology', score: 98 }],
        isActive: false,
      }),
    });

    assert.equal(putRes.status, 200);
    assert.equal(putRes.body.name, 'Alice Updated');
    assert.equal(putRes.body.rollNumber, `ROLL_${runId}_1_UPDATED`);
    assert.equal(putRes.body.email, `alice.updated.${runId}@example.com`);
    assert.equal(putRes.body.isActive, false);
    assert.deepEqual(putRes.body.marks, [{ subject: 'Biology', score: 98 }]);

    const nonExistentId = new mongoose.Types.ObjectId().toString();
    const missingPutRes = await requestJson(`/api/students/${nonExistentId}`, {
      method: 'PUT',
      body: JSON.stringify({
        name: 'Ghost',
        rollNumber: `ROLL_${runId}_GHOST`,
        email: `ghost.${runId}@example.com`,
      }),
    });
    assert.equal(missingPutRes.status, 404);
  });

  it('PATCH /api/students/:id partially updates fields while preserving omitted fields', async () => {
    const emptyPatchRes = await requestJson(`/api/students/${createdIds[0]}`, {
      method: 'PATCH',
      body: JSON.stringify({}),
    });
    assert.equal(emptyPatchRes.status, 400);

    const patchRes = await requestJson(`/api/students/${createdIds[0]}`, {
      method: 'PATCH',
      body: JSON.stringify({
        isActive: true,
      }),
    });

    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.body.isActive, true);
    // Unprovided fields from PUT must remain preserved
    assert.equal(patchRes.body.name, 'Alice Updated');
    assert.equal(patchRes.body.rollNumber, `ROLL_${runId}_1_UPDATED`);
    assert.deepEqual(patchRes.body.marks, [{ subject: 'Biology', score: 98 }]);
  });

  it('DELETE /api/students/:id deletes a student and returns 404 on subsequent lookup', async () => {
    const deleteRes = await requestJson(`/api/students/${createdIds[0]}`, {
      method: 'DELETE',
    });
    assert.equal(deleteRes.status, 200);
    assert.equal(deleteRes.body.status, 'success');
    assert.equal(deleteRes.body.data._id, createdIds[0]);

    const afterDeleteGet = await requestJson(`/api/students/${createdIds[0]}`);
    assert.equal(afterDeleteGet.status, 404);

    const afterDeleteRepeat = await requestJson(`/api/students/${createdIds[0]}`, {
      method: 'DELETE',
    });
    assert.equal(afterDeleteRepeat.status, 404);
  });

  describe('Pagination and Filtering (B4)', () => {
    const b4Tag = `B4_${runId}`;
    const b4Records = [];

    before(async () => {
      // Verify empty database state right after B3 cleanup before seeding B4 fixtures
      const emptyRes = await requestJson('/api/students');
      assert.equal(emptyRes.status, 200);
      assert.equal(emptyRes.body.status, 'success');
      assert.deepEqual(emptyRes.body.data, []);
      assert.deepEqual(emptyRes.body.pagination, {
        totalRecords: 0,
        currentPage: 1,
        pageSize: 10,
        totalPages: 0,
        hasNextPage: false,
        hasPreviousPage: false,
      });

      const fixtures = [
        { name: `Prajwal Sharma ${b4Tag}`, rollNumber: `STU_${runId}_01`, email: `prajwal.sharma.${runId}@example.com`, isActive: true },
        { name: `Prajwal Rao ${b4Tag}`, rollNumber: `STU_${runId}_02`, email: `prajwal.rao.${runId}@example.com`, isActive: false },
        { name: `Aarav Mehta ${b4Tag}`, rollNumber: `STU_${runId}_03`, email: `aarav.mehta.${runId}@example.com`, isActive: true },
        { name: `Neha Verma ${b4Tag}`, rollNumber: `STU_${runId}_04`, email: `neha.verma.${runId}@example.com`, isActive: true },
        { name: `Rohan Kapoor ${b4Tag}`, rollNumber: `STU_${runId}_05`, email: `rohan.kapoor.${runId}@example.com`, isActive: false },
        { name: `Ananya Iyer ${b4Tag}`, rollNumber: `STU_${runId}_06`, email: `ananya.iyer.${runId}@example.com`, isActive: true },
        { name: `Vikram Nair ${b4Tag}`, rollNumber: `STU_${runId}_07`, email: `vikram.nair.${runId}@example.com`, isActive: true },
        { name: `Diya Kulkarni ${b4Tag}`, rollNumber: `STU_${runId}_08`, email: `diya.kulkarni.${runId}@example.com`, isActive: false },
        { name: `Kabir Joshi ${b4Tag}`, rollNumber: `STU_${runId}_09`, email: `kabir.joshi.${runId}@example.com`, isActive: true },
        { name: `Meera Singh ${b4Tag}`, rollNumber: `STU_${runId}_10`, email: `meera.singh.${runId}@example.com`, isActive: true },
        { name: `Siddharth Bose ${b4Tag}`, rollNumber: `STU_${runId}_11`, email: `siddharth.bose.${runId}@example.com`, isActive: false },
        { name: `Zoya Khan ${b4Tag}`, rollNumber: `STU_${runId}_12`, email: `zoya.khan.${runId}@example.com`, isActive: true },
      ];

      for (const item of fixtures) {
        const created = await Student.create(item);
        createdIds.push(created._id.toString());
        b4Records.push(created);
      }
    });

    it('supports default pagination (page=1, limit=10)', async () => {
      const { status, body } = await requestJson('/api/students');
      assert.equal(status, 200);
      assert.equal(body.status, 'success');
      assert.equal(body.data.length, 10);
      assert.deepEqual(body.pagination, {
        totalRecords: 12,
        currentPage: 1,
        pageSize: 10,
        totalPages: 2,
        hasNextPage: true,
        hasPreviousPage: false,
      });
    });

    it('supports custom page and limit with accurate totalRecords and totalPages', async () => {
      const page2 = await requestJson('/api/students?page=2&limit=5');
      assert.equal(page2.status, 200);
      assert.equal(page2.body.data.length, 5);
      assert.deepEqual(page2.body.pagination, {
        totalRecords: 12,
        currentPage: 2,
        pageSize: 5,
        totalPages: 3,
        hasNextPage: true,
        hasPreviousPage: true,
      });

      const page3 = await requestJson('/api/students?page=3&limit=5');
      assert.equal(page3.status, 200);
      assert.equal(page3.body.data.length, 2);
      assert.deepEqual(page3.body.pagination, {
        totalRecords: 12,
        currentPage: 3,
        pageSize: 5,
        totalPages: 3,
        hasNextPage: false,
        hasPreviousPage: true,
      });
    });

    it('supports case-insensitive search across name, rollNumber, and email, escaping regex', async () => {
      // Search by name (mixed case)
      const byName = await requestJson('/api/students?search=pRaJwAl');
      assert.equal(byName.status, 200);
      assert.equal(byName.body.pagination.totalRecords, 2);

      // Search by rollNumber
      const byRoll = await requestJson(`/api/students?search=STU_${runId}_07`);
      assert.equal(byRoll.status, 200);
      assert.equal(byRoll.body.pagination.totalRecords, 1);
      assert.equal(byRoll.body.data[0].rollNumber, `STU_${runId}_07`);

      // Search by email
      const byEmail = await requestJson(`/api/students?search=NEHA.VERMA.${runId}`);
      assert.equal(byEmail.status, 200);
      assert.equal(byEmail.body.pagination.totalRecords, 1);
      assert.equal(byEmail.body.data[0].email, `neha.verma.${runId}@example.com`);

      // Regex characters must be escaped (".*" must not match all records)
      const regexAttempt = await requestJson('/api/students?search=.*');
      assert.equal(regexAttempt.status, 200);
      assert.equal(regexAttempt.body.pagination.totalRecords, 0);
      assert.deepEqual(regexAttempt.body.data, []);
    });

    it('filters by isActive=true and isActive=false', async () => {
      const activeRes = await requestJson('/api/students?isActive=true&limit=20');
      assert.equal(activeRes.status, 200);
      assert.equal(activeRes.body.pagination.totalRecords, 8);
      assert.ok(activeRes.body.data.every((s) => s.isActive === true));

      const inactiveRes = await requestJson('/api/students?isActive=false&limit=20');
      assert.equal(inactiveRes.status, 200);
      assert.equal(inactiveRes.body.pagination.totalRecords, 4);
      assert.ok(inactiveRes.body.data.every((s) => s.isActive === false));
    });

    it('filters by exact rollNumber and case-insensitive email', async () => {
      const exactRoll = await requestJson(`/api/students?rollNumber=STU_${runId}_01`);
      assert.equal(exactRoll.status, 200);
      assert.equal(exactRoll.body.pagination.totalRecords, 1);
      assert.equal(exactRoll.body.data[0].rollNumber, `STU_${runId}_01`);

      // Partial rollNumber must not match exact filter
      const partialRoll = await requestJson(`/api/students?rollNumber=STU_${runId}`);
      assert.equal(partialRoll.status, 200);
      assert.equal(partialRoll.body.pagination.totalRecords, 0);

      const emailRes = await requestJson(
        `/api/students?email=${encodeURIComponent(`PRAJWAL.SHARMA.${runId}@EXAMPLE.COM`)}`
      );
      assert.equal(emailRes.status, 200);
      assert.equal(emailRes.body.pagination.totalRecords, 1);
      assert.equal(emailRes.body.data[0].email, `prajwal.sharma.${runId}@example.com`);
    });

    it('combines multiple filters using AND logic before pagination', async () => {
      const combined = await requestJson('/api/students?search=prajwal&isActive=true&page=1&limit=10');
      assert.equal(combined.status, 200);
      assert.equal(combined.body.pagination.totalRecords, 1);
      assert.equal(combined.body.pagination.totalPages, 1);
      assert.equal(combined.body.data.length, 1);
      assert.equal(combined.body.data[0].rollNumber, `STU_${runId}_01`);
    });

    it('supports ascending and descending sorting on whitelisted fields', async () => {
      const ascRes = await requestJson('/api/students?sortBy=name&order=asc&limit=12');
      assert.equal(ascRes.status, 200);
      assert.ok(ascRes.body.data[0].name.startsWith('Aarav Mehta'));
      assert.ok(ascRes.body.data[11].name.startsWith('Zoya Khan'));

      const descRes = await requestJson('/api/students?sortBy=name&order=desc&limit=12');
      assert.equal(descRes.status, 200);
      assert.ok(descRes.body.data[0].name.startsWith('Zoya Khan'));
      assert.ok(descRes.body.data[11].name.startsWith('Aarav Mehta'));
    });

    it('rejects invalid pagination, limit > 100, invalid sortBy/order, and unsafe query operators', async () => {
      const invalidCases = [
        '/api/students?page=0',
        '/api/students?page=-1',
        '/api/students?page=abc',
        '/api/students?page=1.5',
        '/api/students?limit=0',
        '/api/students?limit=-5',
        '/api/students?limit=abc',
        '/api/students?limit=101',
        '/api/students?sortBy=password',
        '/api/students?sortBy=__v',
        '/api/students?order=sideways',
        '/api/students?isActive=maybe',
        '/api/students?search=a&search=b',
        '/api/students?$where=1',
      ];

      for (const path of invalidCases) {
        const res = await requestJson(path);
        assert.equal(res.status, 400, `Expected 400 for ${path}, got ${res.status}`);
        assert.equal(res.body.status, 'error');
      }
    });
  });

  describe('JWT Authentication (B5)', () => {
    const authEmail = `admin.${runId}@example.com`;
    const authPassword = 'StrongPassword123';
    let registeredUserId;
    let loginToken;

    it('POST /api/auth/register creates a user, hashes password in MongoDB, and never returns password hash', async () => {
      const res = await requestJson('/api/auth/register', {
        auth: false,
        method: 'POST',
        body: JSON.stringify({
          name: 'Student Admin',
          email: `Admin.${runId}@Example.com`,
          password: authPassword,
        }),
      });

      assert.equal(res.status, 201);
      assert.equal(res.body.status, 'success');
      assert.ok(typeof res.body.token === 'string' && res.body.token.length > 0);
      assert.ok(res.body.user && res.body.user._id);
      registeredUserId = res.body.user._id;
      createdUserIds.push(registeredUserId);

      assert.equal(res.body.user.name, 'Student Admin');
      assert.equal(res.body.user.email, authEmail);
      assert.equal(Object.prototype.hasOwnProperty.call(res.body.user, 'password'), false);
      assert.equal(JSON.stringify(res.body).includes('$2'), false);

      // Verify password is stored hashed in MongoDB
      const storedUser = await User.findById(registeredUserId).select('+password');
      assert.ok(storedUser);
      assert.notEqual(storedUser.password, authPassword);
      assert.ok(storedUser.password.startsWith('$2'));
      const hashMatches = await bcrypt.compare(authPassword, storedUser.password);
      assert.equal(hashMatches, true);
    });

    it('POST /api/auth/register rejects duplicate email (409), missing fields, invalid email, and short password (400)', async () => {
      const dupRes = await requestJson('/api/auth/register', {
        auth: false,
        method: 'POST',
        body: JSON.stringify({
          name: 'Duplicate Admin',
          email: authEmail,
          password: authPassword,
        }),
      });
      if (dupRes.body?.user?._id) createdUserIds.push(dupRes.body.user._id);
      assert.equal(dupRes.status, 409);
      assert.equal(dupRes.body.status, 'error');

      const invalidPayloads = [
        {},
        { email: `missing.name.${runId}@example.com`, password: authPassword },
        { name: 'Missing Email', password: authPassword },
        { name: 'Missing Password', email: `missing.pw.${runId}@example.com` },
        { name: 'Bad Email', email: 'not-an-email', password: authPassword },
        { name: 'Short Pw', email: `short.${runId}@example.com`, password: 'short' },
      ];

      for (const payload of invalidPayloads) {
        const res = await requestJson('/api/auth/register', {
          auth: false,
          method: 'POST',
          body: JSON.stringify(payload),
        });
        if (res.body?.user?._id) createdUserIds.push(res.body.user._id);
        assert.equal(res.status, 400);
        assert.equal(res.body.status, 'error');
      }
    });

    it('POST /api/auth/login verifies credentials, returns verifiable JWT, and rejects invalid credentials generically', async () => {
      const loginRes = await requestJson('/api/auth/login', {
        auth: false,
        method: 'POST',
        body: JSON.stringify({
          email: authEmail,
          password: authPassword,
        }),
      });

      assert.equal(loginRes.status, 200);
      assert.equal(loginRes.body.status, 'success');
      assert.ok(typeof loginRes.body.token === 'string' && loginRes.body.token.length > 0);
      assert.equal(loginRes.body.user._id, registeredUserId);
      assert.equal(Object.prototype.hasOwnProperty.call(loginRes.body.user, 'password'), false);
      loginToken = loginRes.body.token;

      const decoded = jwt.verify(loginToken, process.env.JWT_SECRET);
      assert.equal(decoded.sub, registeredUserId);
      assert.equal(decoded.email, authEmail);

      // Incorrect password and unknown email must return HTTP 401 with identical generic message
      const wrongPassRes = await requestJson('/api/auth/login', {
        auth: false,
        method: 'POST',
        body: JSON.stringify({
          email: authEmail,
          password: 'WrongPassword123',
        }),
      });
      assert.equal(wrongPassRes.status, 401);
      assert.equal(wrongPassRes.body.status, 'error');

      const unknownEmailRes = await requestJson('/api/auth/login', {
        auth: false,
        method: 'POST',
        body: JSON.stringify({
          email: `unknown.${runId}@example.com`,
          password: authPassword,
        }),
      });
      assert.equal(unknownEmailRes.status, 401);
      assert.equal(unknownEmailRes.body.message, wrongPassRes.body.message);

      // Missing login fields
      const missingLoginFields = [
        {},
        { email: authEmail },
        { password: authPassword },
      ];
      for (const payload of missingLoginFields) {
        const res = await requestJson('/api/auth/login', {
          auth: false,
          method: 'POST',
          body: JSON.stringify(payload),
        });
        assert.equal(res.status, 400);
      }
    });

    it('rejects unauthenticated requests across all six protected student endpoints with HTTP 401', async () => {
      const sampleId = new mongoose.Types.ObjectId().toString();
      const endpoints = [
        { method: 'GET', path: '/api/students' },
        { method: 'POST', path: '/api/students', body: { name: 'Unauth Student' } },
        { method: 'GET', path: `/api/students/${sampleId}` },
        {
          method: 'PUT',
          path: `/api/students/${sampleId}`,
          body: { name: 'Unauth', rollNumber: 'U1', email: 'u1@example.com' },
        },
        { method: 'PATCH', path: `/api/students/${sampleId}`, body: { name: 'Unauth' } },
        { method: 'DELETE', path: `/api/students/${sampleId}` },
      ];

      for (const endpoint of endpoints) {
        const res = await requestJson(endpoint.path, {
          auth: false,
          method: endpoint.method,
          ...(endpoint.body ? { body: JSON.stringify(endpoint.body) } : {}),
        });
        assert.equal(
          res.status,
          401,
          `Expected 401 for unauthenticated ${endpoint.method} ${endpoint.path}, got ${res.status}`
        );
        assert.equal(res.body.status, 'error');
      }
    });

    it('enforces valid Bearer JWT in middleware (valid, malformed, wrong secret, expired, wrong scheme)', async () => {
      // Valid token from login
      const validRes = await requestJson('/api/students', {
        auth: false,
        headers: { Authorization: `Bearer ${loginToken}` },
      });
      assert.equal(validRes.status, 200);

      const wrongSecretToken = jwt.sign({ sub: registeredUserId }, 'wrong_secret_for_testing_12345');
      const expiredToken = jwt.sign({ sub: registeredUserId }, process.env.JWT_SECRET, {
        expiresIn: '-1s',
      });

      const invalidAuthHeaders = [
        'Bearer',
        'Bearer not-a-valid-jwt',
        `Token ${loginToken}`,
        `Basic ${loginToken}`,
        `Bearer ${wrongSecretToken}`,
        `Bearer ${expiredToken}`,
      ];

      for (const headerValue of invalidAuthHeaders) {
        const res = await requestJson('/api/students', {
          auth: false,
          headers: { Authorization: headerValue },
        });
        assert.equal(res.status, 401, `Expected 401 for header "${headerValue}", got ${res.status}`);
        assert.equal(res.body.status, 'error');
      }
    });

    it('fails safely when JWT_SECRET is missing or uses an unsafe placeholder', () => {
      const originalSecret = process.env.JWT_SECRET;
      try {
        delete process.env.JWT_SECRET;
        assert.throws(() => getJwtConfig(), { statusCode: 500 });

        process.env.JWT_SECRET = 'your_secret_key';
        assert.throws(() => getJwtConfig(), { statusCode: 500 });

        process.env.JWT_SECRET = 'short';
        assert.throws(() => getJwtConfig(), { statusCode: 500 });
      } finally {
        process.env.JWT_SECRET = originalSecret;
      }
    });
  });

  describe('Security Layers (B6)', () => {
    it('sets Helmet security headers and removes X-Powered-By', async () => {
      const response = await fetch(`${baseUrl}/health`);
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('x-powered-by'), null);
      assert.ok(response.headers.get('content-security-policy'));
      assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
      assert.ok(response.headers.get('x-frame-options'));
      assert.ok(response.headers.get('referrer-policy'));
    });

    it('enforces origin-restricted CORS and handles OPTIONS preflight', async () => {
      const allowedRes = await fetch(`${baseUrl}/health`, {
        headers: { Origin: 'http://localhost:5173' },
      });
      assert.equal(allowedRes.status, 200);
      assert.equal(allowedRes.headers.get('access-control-allow-origin'), 'http://localhost:5173');

      const disallowedRes = await fetch(`${baseUrl}/health`, {
        headers: { Origin: 'https://evil.example.com' },
      });
      assert.equal(disallowedRes.status, 200);
      assert.equal(disallowedRes.headers.get('access-control-allow-origin'), null);

      const preflightRes = await fetch(`${baseUrl}/api/students`, {
        method: 'OPTIONS',
        headers: {
          Origin: 'http://localhost:5173',
          'Access-Control-Request-Method': 'POST',
          'Access-Control-Request-Headers': 'Authorization, Content-Type',
        },
      });
      assert.equal(preflightRes.status, 204);
      assert.equal(preflightRes.headers.get('access-control-allow-origin'), 'http://localhost:5173');
      const allowMethods = preflightRes.headers.get('access-control-allow-methods') || '';
      const allowHeaders = preflightRes.headers.get('access-control-allow-headers') || '';
      assert.ok(allowMethods.includes('POST'));
      assert.ok(allowHeaders.includes('Authorization'));
      assert.ok(allowHeaders.includes('Content-Type'));
    });

    it('rejects oversized payloads with HTTP 413 and malformed JSON with HTTP 400', async () => {
      const largeName = 'A'.repeat(20 * 1024);
      const oversizedRes = await requestJson('/api/students', {
        method: 'POST',
        body: JSON.stringify({ name: largeName }),
      });
      assert.equal(oversizedRes.status, 413);
      assert.equal(oversizedRes.body.status, 'error');

      const malformedRes = await fetch(`${baseUrl}/api/students`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: '{"name": "Broken JSON"',
      });
      const malformedBody = await malformedRes.json();
      assert.equal(malformedRes.status, 400);
      assert.equal(malformedBody.status, 'error');
    });

    it('blocks NoSQL operator injection and unexpected array/object types while keeping safe search working', async () => {
      const loginOperatorRes = await requestJson('/api/auth/login', {
        auth: false,
        method: 'POST',
        body: JSON.stringify({
          email: { $ne: null },
          password: { $gt: '' },
        }),
      });
      assert.equal(loginOperatorRes.status, 400);

      const loginArrayRes = await requestJson('/api/auth/login', {
        auth: false,
        method: 'POST',
        body: JSON.stringify({
          email: [`runner.${runId}@example.com`],
          password: 'RunnerPassword123',
        }),
      });
      assert.equal(loginArrayRes.status, 400);

      const studentBodyOperatorRes = await requestJson('/api/students', {
        method: 'POST',
        body: JSON.stringify({
          name: 'Injected',
          marks: [{ subject: { $where: '1' }, score: 90 }],
        }),
      });
      assert.equal(studentBodyOperatorRes.status, 400);

      const studentArrayNameRes = await requestJson('/api/students', {
        method: 'POST',
        body: JSON.stringify({
          name: ['ArrayName'],
        }),
      });
      assert.equal(studentArrayNameRes.status, 400);

      const queryInjectionPaths = [
        '/api/students?name[$ne]=null',
        '/api/students?email[$gt]=',
        '/api/students?$where=sleep(1)',
      ];
      for (const path of queryInjectionPaths) {
        const res = await requestJson(path);
        assert.equal(res.status, 400, `Expected 400 for ${path}, got ${res.status}`);
      }

      // Safe search containing $ literal as text must remain functional
      const safeSearchRes = await requestJson(`/api/students?search=${encodeURIComponent('price$100')}`);
      assert.equal(safeSearchRes.status, 200);
      assert.equal(safeSearchRes.body.status, 'success');
    });

    it('enforces general API and strict authentication rate limits with 429 while keeping /health available', async () => {
      const isolatedApp = createApp({
        apiRateLimit: { windowMs: 60000, limit: 6 },
        authRateLimit: { windowMs: 60000, limit: 2 },
      });

      const isolatedServer = await new Promise((resolve) => {
        const srv = isolatedApp.listen(0, () => resolve(srv));
      });

      try {
        const { port } = isolatedServer.address();
        const isolatedUrl = `http://127.0.0.1:${port}`;

        // 2 login attempts allowed, 3rd rejected with 429
        for (let i = 0; i < 2; i += 1) {
          const res = await fetch(`${isolatedUrl}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: 'nobody@example.com', password: 'WrongPassword123' }),
          });
          assert.equal(res.status, 401);
          assert.ok(res.headers.get('ratelimit-limit'));
        }

        const login429 = await fetch(`${isolatedUrl}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'nobody@example.com', password: 'WrongPassword123' }),
        });
        const login429Body = await login429.json();
        assert.equal(login429.status, 429);
        assert.equal(login429Body.status, 'error');

        // Register limiter is independent and blocks on 3rd attempt
        for (let i = 0; i < 2; i += 1) {
          const res = await fetch(`${isolatedUrl}/api/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: 'Bad', email: 'bad', password: 'short' }),
          });
          assert.equal(res.status, 400);
        }

        const reg429 = await fetch(`${isolatedUrl}/api/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: 'Bad', email: 'bad', password: 'short' }),
        });
        assert.equal(reg429.status, 429);

        // 6th general /api request was already consumed above; 7th /api/students request triggers general API 429
        const api429 = await fetch(`${isolatedUrl}/api/students`);
        const api429Body = await api429.json();
        assert.equal(api429.status, 429);
        assert.equal(api429Body.status, 'error');

        // /health must remain unaffected even after /api rate limit is exhausted
        const healthRes = await fetch(`${isolatedUrl}/health`);
        assert.equal(healthRes.status, 200);
        assert.deepEqual(await healthRes.json(), { status: 'ok' });
      } finally {
        await new Promise((resolve) => isolatedServer.close(resolve));
      }
    });

    it('applies custom DNS servers only on Windows (win32) and leaves Linux/Render default DNS untouched', () => {
      let calledWith = null;
      const mockDns = {
        setServers: (servers) => {
          calledWith = servers;
        },
      };

      const linuxApplied = connectDB.configureDnsForPlatform('linux', mockDns);
      assert.equal(linuxApplied, false);
      assert.equal(calledWith, null);

      const darwinApplied = connectDB.configureDnsForPlatform('darwin', mockDns);
      assert.equal(darwinApplied, false);
      assert.equal(calledWith, null);

      const winApplied = connectDB.configureDnsForPlatform('win32', mockDns);
      assert.equal(winApplied, true);
      assert.deepEqual(calledWith, ['8.8.8.8', '1.1.1.1']);
    });
  });
});
