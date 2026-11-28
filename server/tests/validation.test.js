import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateLogin, validateSignup } from '../../shared/validation.js';

const good = { name: 'Asha Rao', email: 'asha@example.com', password: 'Str0ng!Pass' };

test('accepts a valid signup and normalises name and email', () => {
  const r = validateSignup({ name: '  Asha   Rao ', email: ' ASHA@Example.com ', password: good.password });
  assert.equal(r.valid, true);
  assert.deepEqual(r.values, { name: 'Asha Rao', email: 'asha@example.com', password: good.password });
});

test('reports every empty field', () => {
  const r = validateSignup({ name: '', email: '', password: '' });
  assert.equal(r.valid, false);
  assert.equal(r.errors.name, 'Name is required.');
  assert.equal(r.errors.email, 'Email is required.');
  assert.equal(r.errors.password, 'Password is required.');
});

test('treats whitespace-only and missing fields as empty', () => {
  const r = validateSignup({ name: '   ', email: '   ' });
  assert.equal(r.errors.name, 'Name is required.');
  assert.equal(r.errors.email, 'Email is required.');
  assert.equal(r.errors.password, 'Password is required.');
  assert.equal(validateSignup().valid, false);
});

test('rejects invalid names', () => {
  assert.match(validateSignup({ ...good, name: 'A' }).errors.name, /at least 2/);
  assert.match(validateSignup({ ...good, name: 'x'.repeat(61) }).errors.name, /at most 60/);
  assert.match(validateSignup({ ...good, name: 'R2D2' }).errors.name, /only contain letters/);
  assert.equal(validateSignup({ ...good, name: "Mary-Jane O'Neil" }).valid, true);
  assert.equal(validateSignup({ ...good, name: 'José Müller' }).valid, true);
});

test('rejects malformed emails', () => {
  for (const email of ['plainaddress', 'a@b', 'a@b.c', 'two@@example.com', 'sp ace@example.com']) {
    assert.equal(validateSignup({ ...good, email }).errors.email, 'Enter a valid email address.', email);
  }
});

test('lists exactly which password rules a weak password misses', () => {
  const r = validateSignup({ ...good, password: 'password' });
  assert.equal(r.valid, false);
  assert.match(r.errors.password, /one uppercase letter/);
  assert.match(r.errors.password, /one number/);
  assert.match(r.errors.password, /one special character/);
  assert.doesNotMatch(r.errors.password, /lowercase/);
  assert.match(validateSignup({ ...good, password: 'Sh0rt!' }).errors.password, /at least 8 characters/);
});

test('rejects passwords longer than bcrypt can hash', () => {
  const r = validateSignup({ ...good, password: `Aa1!${'x'.repeat(70)}` });
  assert.match(r.errors.password, /at most 72/);
});

test('checks the confirm field only when it is sent', () => {
  assert.equal(validateSignup(good).valid, true);
  assert.equal(validateSignup({ ...good, confirmPassword: '' }).errors.confirmPassword, 'Please confirm your password.');
  assert.equal(validateSignup({ ...good, confirmPassword: 'nope' }).errors.confirmPassword, 'Passwords do not match.');
  assert.equal(validateSignup({ ...good, confirmPassword: good.password }).valid, true);
});

test('login requires both fields and a valid email', () => {
  const empty = validateLogin({ email: '', password: '' });
  assert.equal(empty.errors.email, 'Email is required.');
  assert.equal(empty.errors.password, 'Password is required.');
  assert.equal(validateLogin({ email: 'bad', password: 'x' }).errors.email, 'Enter a valid email address.');
  assert.equal(validateLogin({ email: 'A@B.co', password: 'x' }).valid, true);
});
