import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateAuthForm } from './authValidation.js';

test('signin validates required email and password', () => {
  const empty = validateAuthForm('signin', { email: '', password: '' });
  assert.equal(empty.valid, false);
  assert.ok(empty.errors.email);
  assert.ok(empty.errors.password);
  assert.equal(empty.errors.name, undefined);

  const badEmail = validateAuthForm('signin', { email: 'not-an-email', password: 'secret' });
  assert.equal(badEmail.valid, false);
  assert.ok(badEmail.errors.email);
  assert.equal(badEmail.errors.password, undefined);

  const valid = validateAuthForm('signin', { email: 'alex@example.com', password: 'any' });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, {});
});

test('signup enforces name, valid email, and minimum 8-character password', () => {
  const shortPass = validateAuthForm('signup', {
    name: '   ',
    email: 'alex@example.com',
    password: 'short',
  });
  assert.equal(shortPass.valid, false);
  assert.ok(shortPass.errors.name);
  assert.equal(shortPass.errors.email, undefined);
  assert.ok(shortPass.errors.password);

  const valid = validateAuthForm('signup', {
    name: 'Alex Rivera',
    email: 'alex@example.com',
    password: 'password123',
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, {});
});
