import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { makeApp, STAFF } from './helpers.js';
import { COOKIE_NAME } from '../src/auth.js';

test('signup creates a user, hashes the password and starts a session', async () => {
  const { app, db } = makeApp();
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/signup').send({ ...STAFF, email: 'NEW@Test.dev' });

  assert.equal(res.status, 201);
  assert.deepEqual(res.body.user, { id: 1, name: STAFF.name, email: 'new@test.dev' });
  const cookie = res.headers['set-cookie'][0];
  assert.match(cookie, new RegExp(`^${COOKIE_NAME}=`));
  assert.match(cookie, /HttpOnly/i);
  assert.match(cookie, /SameSite=Lax/i);

  const row = db.prepare('SELECT password_hash FROM users WHERE id = 1').get();
  assert.notEqual(row.password_hash, STAFF.password);
  assert.match(row.password_hash, /^\$2[aby]\$/);

  const me = await agent.get('/api/auth/me');
  assert.equal(me.status, 200);
  assert.equal(me.body.user.email, 'new@test.dev');
});

test('signup with empty fields returns 400 with a message per field', async () => {
  const { app } = makeApp();
  const res = await request(app).post('/api/auth/signup').send({});
  assert.equal(res.status, 400);
  assert.deepEqual(Object.keys(res.body.fieldErrors).sort(), ['email', 'name', 'password']);
});

test('signup with a weak password returns 400', async () => {
  const { app } = makeApp();
  const res = await request(app).post('/api/auth/signup').send({ ...STAFF, password: 'weakpass' });
  assert.equal(res.status, 400);
  assert.match(res.body.fieldErrors.password, /uppercase/);
});

test('signup with a duplicate email (any letter case) returns 409', async () => {
  const { app } = makeApp();
  await request(app).post('/api/auth/signup').send(STAFF).expect(201);
  const res = await request(app).post('/api/auth/signup').send({ ...STAFF, email: STAFF.email.toUpperCase() });
  assert.equal(res.status, 409);
  assert.equal(res.body.fieldErrors.email, 'An account with this email already exists.');
});

test('login with the right password succeeds; email is case-insensitive', async () => {
  const { app } = makeApp();
  await request(app).post('/api/auth/signup').send(STAFF).expect(201);
  const res = await request(app).post('/api/auth/login').send({ email: ` ${STAFF.email.toUpperCase()} `, password: STAFF.password });
  assert.equal(res.status, 200);
  assert.equal(res.body.user.email, STAFF.email);
  assert.ok(res.headers['set-cookie']);
});

test('wrong password and unknown email give the same generic 401', async () => {
  const { app } = makeApp();
  await request(app).post('/api/auth/signup').send(STAFF).expect(201);
  const wrongPw = await request(app).post('/api/auth/login').send({ email: STAFF.email, password: 'Wrong!Pass1' });
  const noUser = await request(app).post('/api/auth/login').send({ email: 'ghost@test.dev', password: 'Wrong!Pass1' });
  assert.equal(wrongPw.status, 401);
  assert.equal(noUser.status, 401);
  assert.equal(wrongPw.body.message, noUser.body.message);
  assert.equal(wrongPw.headers['set-cookie'], undefined);
});

test('empty login returns 400 with field errors', async () => {
  const { app } = makeApp();
  const res = await request(app).post('/api/auth/login').send({ email: '', password: '' });
  assert.equal(res.status, 400);
  assert.equal(res.body.fieldErrors.email, 'Email is required.');
  assert.equal(res.body.fieldErrors.password, 'Password is required.');
});

test('malformed JSON body returns 400, not 500', async () => {
  const { app } = makeApp();
  const res = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{"email":');
  assert.equal(res.status, 400);
});

test('protected routes reject missing and tampered tokens', async () => {
  const { app } = makeApp();
  assert.equal((await request(app).get('/api/customers')).status, 401);
  assert.equal((await request(app).get('/api/dashboard/summary')).status, 401);
  const tampered = await request(app).get('/api/customers').set('Cookie', `${COOKIE_NAME}=not.a.jwt`);
  assert.equal(tampered.status, 401);
});

test('logout clears the session', async () => {
  const { app } = makeApp();
  const agent = request.agent(app);
  await agent.post('/api/auth/signup').send(STAFF).expect(201);
  await agent.post('/api/auth/logout').expect(204);
  assert.equal((await agent.get('/api/auth/me')).status, 401);
});
