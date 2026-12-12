process.env.NODE_ENV = 'test';
require('dotenv').config();

const mongoose = require('mongoose');
const request = require('supertest');
const createApp = require('../src/app');

const TEST_URI = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/devlog_test';

if (!/test/i.test(TEST_URI)) {
  // The tests wipe the database, so refuse to run against anything that
  // does not look like a test database.
  throw new Error(`TEST_MONGO_URI must point to a test database (got ${TEST_URI})`);
}

const app = createApp();
const api = () => request(app);

async function connect() {
  await mongoose.connect(TEST_URI);
  await mongoose.connection.db.dropDatabase();
}

async function clear() {
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
}

async function disconnect() {
  await mongoose.connection.db.dropDatabase();
  await mongoose.disconnect();
}

let counter = 0;

/** Registers a user and returns { token, user, auth } where auth is the header value. */
async function registerUser(name = 'User') {
  counter += 1;
  const res = await api()
    .post('/api/auth/register')
    .send({ name, email: `${name.toLowerCase()}${counter}@test.dev`, password: 'Password123' });
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { ...res.body, auth: `Bearer ${res.body.token}` };
}

async function createProject(owner, name = 'Test Project') {
  const res = await api().post('/api/projects').set('Authorization', owner.auth).send({ name });
  if (res.status !== 201) throw new Error(`create project failed: ${res.status}`);
  return res.body.project;
}

async function addMember(owner, projectId, member) {
  const res = await api()
    .post(`/api/projects/${projectId}/members`)
    .set('Authorization', owner.auth)
    .send({ email: member.user.email });
  if (res.status !== 201) throw new Error(`add member failed: ${res.status}`);
  return res.body.project;
}

async function createIssue(user, projectId, fields = {}) {
  const res = await api()
    .post(`/api/projects/${projectId}/issues`)
    .set('Authorization', user.auth)
    .send({ title: 'Something is broken', ...fields });
  if (res.status !== 201) throw new Error(`create issue failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.issue;
}

module.exports = { api, connect, clear, disconnect, registerUser, createProject, addMember, createIssue };
