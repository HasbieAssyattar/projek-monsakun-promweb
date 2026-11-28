const test = require('node:test');
const assert = require('node:assert/strict');
const { signToken, verifyToken, hashPassword, verifyPassword } = require('./auth');
const { parseEquation, evaluateStorySlots } = require('./routes/levels');
const { validateAndNormalizeCards } = require('./routes/admin');

test('JWT signToken and verifyToken accept valid token and reject tampering', () => {
  const token = signToken({ id: 7, username: 'guru1', role: 'teacher' });
  const payload = verifyToken(token);
  assert.equal(payload.sub, 7);
  assert.equal(payload.role, 'teacher');

  const tampered = `${token.slice(0, -2)}xx`;
  assert.equal(verifyToken(tampered), null);
  assert.equal(verifyToken('not-a-jwt'), null);
});

test('scrypt hashPassword and verifyPassword validate and flag legacy plaintext', () => {
  const hashed = hashPassword('rahasia123');
  assert.ok(hashed.startsWith('scrypt$'));
  assert.deepEqual(verifyPassword('rahasia123', hashed), { valid: true, needsUpgrade: false });
  assert.deepEqual(verifyPassword('salah', hashed), { valid: false, needsUpgrade: false });

  assert.deepEqual(verifyPassword('123456', '123456'), { valid: true, needsUpgrade: true });
  assert.deepEqual(verifyPassword('salah', '123456'), { valid: false, needsUpgrade: false });
});

test('parseEquation extracts operands and operation type', () => {
  assert.deepEqual(parseEquation('3 + 4 = 7'), { first: 3, second: 4, op: 'ADD' });
  assert.deepEqual(parseEquation('9 - 4 = 5'), { first: 9, second: 4, op: 'SUB' });
  assert.deepEqual(parseEquation('invalid'), { first: 3, second: 4, op: 'ADD' });
});

test('validateAndNormalizeCards checks required roles and operation_type', () => {
  const ok = validateAndNormalizeCards([
    { sentence_text: 'Ada 9 apel.', card_role: 'INITIAL', object_name: 'Apel', quantity: '9' },
    { sentence_text: 'Dimakan 4 apel.', card_role: 'CHANGE', object_name: 'apel', quantity: 4, operation_type: 'SUB' },
    { sentence_text: 'Berapa sisa apel?', card_role: 'QUESTION', object_name: 'apel', quantity: '' },
  ]);
  assert.equal(ok.error, undefined);
  assert.equal(ok.cards[0].object_name, 'apel');
  assert.equal(ok.cards[1].operation_type, 'SUB');
  assert.equal(ok.cards[2].quantity, null);

  const missingQuestion = validateAndNormalizeCards([
    { sentence_text: 'A', card_role: 'INITIAL', object_name: 'apel', quantity: 1 },
    { sentence_text: 'B', card_role: 'CHANGE', object_name: 'apel', quantity: 2 },
    { sentence_text: 'C', card_role: 'CHANGE', object_name: 'apel', quantity: 3 },
  ]);
  assert.ok(missingQuestion.error);
});

test('evaluateStorySlots checks syntax, object, operation, order, and value', () => {
  const init9 = { card_role: 'INITIAL', object_name: 'apel', quantity: 9, operation_type: null };
  const sub4 = { card_role: 'CHANGE', object_name: 'apel', quantity: 4, operation_type: 'SUB' };
  const add4 = { card_role: 'CHANGE', object_name: 'apel', quantity: 4, operation_type: 'ADD' };
  const sub4Jeruk = { card_role: 'CHANGE', object_name: 'jeruk', quantity: 4, operation_type: 'SUB' };
  const init4 = { card_role: 'INITIAL', object_name: 'apel', quantity: 4, operation_type: null };
  const sub9 = { card_role: 'CHANGE', object_name: 'apel', quantity: 9, operation_type: 'SUB' };
  const sub2 = { card_role: 'CHANGE', object_name: 'apel', quantity: 2, operation_type: 'SUB' };
  const qApel = { card_role: 'QUESTION', object_name: 'apel', quantity: null, operation_type: null };

  assert.equal(evaluateStorySlots([init9, sub4, qApel], '9 - 4 = 5').isCorrect, true);
  assert.equal(evaluateStorySlots([sub4, init9, qApel], '9 - 4 = 5').errorType, 'SYNTAX');
  assert.equal(evaluateStorySlots([init9, sub4Jeruk, qApel], '9 - 4 = 5').errorType, 'OBJECT');
  assert.equal(evaluateStorySlots([init9, add4, qApel], '9 - 4 = 5').errorType, 'OPERATION');
  assert.equal(evaluateStorySlots([init4, sub9, qApel], '9 - 4 = 5').errorType, 'NUMBER_ORDER');
  assert.equal(evaluateStorySlots([init9, sub2, qApel], '9 - 4 = 5').errorType, 'NUMBER_VALUE');
});
