const test = require('node:test');
const assert = require('node:assert/strict');
const { signToken, verifyToken, hashPassword, verifyPassword } = require('./auth');
const { parseEquation, evaluateStorySlots, annotateLevelLocks } = require('./routes/levels');
const { validateAndNormalizeCards, escapeCsvCell } = require('./routes/admin');
const { rankLeaderboardEntries, calcQuestionPoints } = require('./routes/leaderboard');
const { verifyTurnstileToken, shouldAutoStartTutorial } = require('./routes/auth');
const LEVEL_3_DATA = require('./seeds/level3');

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
  assert.deepEqual(parseEquation('6 × 3 = 18'), { first: 6, second: 3, op: 'MUL' });
  assert.deepEqual(parseEquation('12 ÷ 4 = 3'), { first: 12, second: 4, op: 'DIV' });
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

  const mulOk = validateAndNormalizeCards([
    { sentence_text: 'Ada 4 kotak pensil.', card_role: 'INITIAL', object_name: 'pensil', quantity: 4 },
    { sentence_text: 'Tiap kotak berisi 3 pensil.', card_role: 'CHANGE', object_name: 'pensil', quantity: 3, operation_type: 'MUL' },
    { sentence_text: 'Berapa jumlah pensil?', card_role: 'QUESTION', object_name: 'pensil', quantity: '' },
  ]);
  assert.equal(mulOk.error, undefined);
  assert.equal(mulOk.cards[1].operation_type, 'MUL');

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
  const mul4 = { card_role: 'CHANGE', object_name: 'apel', quantity: 4, operation_type: 'MUL' };
  const div3 = { card_role: 'CHANGE', object_name: 'apel', quantity: 3, operation_type: 'DIV' };
  const sub4Jeruk = { card_role: 'CHANGE', object_name: 'jeruk', quantity: 4, operation_type: 'SUB' };
  const init4 = { card_role: 'INITIAL', object_name: 'apel', quantity: 4, operation_type: null };
  const sub9 = { card_role: 'CHANGE', object_name: 'apel', quantity: 9, operation_type: 'SUB' };
  const sub2 = { card_role: 'CHANGE', object_name: 'apel', quantity: 2, operation_type: 'SUB' };
  const qApel = { card_role: 'QUESTION', object_name: 'apel', quantity: null, operation_type: null };

  assert.equal(evaluateStorySlots([init9, sub4, qApel], '9 - 4 = 5').isCorrect, true);
  assert.equal(evaluateStorySlots([init9, mul4, qApel], '9 × 4 = 36').isCorrect, true);
  assert.equal(evaluateStorySlots([init9, div3, qApel], '9 ÷ 3 = 3').isCorrect, true);
  assert.equal(evaluateStorySlots([init9, mul4, qApel], '9 ÷ 4 = 2').errorType, 'OPERATION');
  assert.equal(evaluateStorySlots([sub4, init9, qApel], '9 - 4 = 5').errorType, 'SYNTAX');
  assert.equal(evaluateStorySlots([init9, sub4Jeruk, qApel], '9 - 4 = 5').errorType, 'OBJECT');
  assert.equal(evaluateStorySlots([init9, add4, qApel], '9 - 4 = 5').errorType, 'OPERATION');
  assert.equal(evaluateStorySlots([init4, sub9, qApel], '9 - 4 = 5').errorType, 'NUMBER_ORDER');
  assert.equal(evaluateStorySlots([init9, sub2, qApel], '9 - 4 = 5').errorType, 'NUMBER_VALUE');
});

test('rankLeaderboardEntries sorts by totalPoints then completedQuestions then avgScore', () => {
  const ranked = rankLeaderboardEntries([
    { username: 'budi', totalPoints: 1800, completedQuestions: 20, avgScorePerQuestion: 90 },
    { username: 'ani', totalPoints: 1960, completedQuestions: 20, avgScorePerQuestion: 98 },
    { username: 'citra', totalPoints: 1800, completedQuestions: 20, avgScorePerQuestion: 95 },
    { username: 'doni', totalPoints: 1800, completedQuestions: 19, avgScorePerQuestion: 95 },
  ]);
  assert.deepEqual(
    ranked.map((r) => [r.rank, r.username]),
    [
      [1, 'ani'],
      [2, 'citra'],
      [3, 'budi'],
      [4, 'doni'],
    ]
  );
});

test('annotateLevelLocks locks sequential levels for students but not staff', () => {
  const sample = [
    { id: 1, class_id: null, level_number: 1, isCompleted: true },
    { id: 2, class_id: null, level_number: 2, isCompleted: false },
    { id: 3, class_id: null, level_number: 3, isCompleted: false },
    { id: 4, class_id: 1, level_number: 1, isCompleted: false },
    { id: 5, class_id: 1, level_number: 2, isCompleted: false },
  ];
  const forStudent = annotateLevelLocks(sample, 'student').map((l) => l.isLocked);
  assert.deepEqual(forStudent, [false, false, true, false, true]);

  const forTeacher = annotateLevelLocks(sample, 'teacher').map((l) => l.isLocked);
  assert.deepEqual(forTeacher, [false, false, false, false, false]);
});

test('verifyTurnstileToken rejects missing token immediately', async () => {
  const res = await verifyTurnstileToken('');
  assert.equal(res.ok, false);
  assert.ok(res.message);
});

test('escapeCsvCell neutralizes formula injection and escapes quotes/commas', () => {
  assert.equal(escapeCsvCell('=CMD|test'), "'=CMD|test");
  assert.equal(escapeCsvCell('+1+1'), "'+1+1");
  assert.equal(escapeCsvCell('a, "b"'), '"a, ""b"""');
  assert.equal(escapeCsvCell(null), '');
});

test('calcQuestionPoints awards 100 on 1st try and floors at 60', () => {
  assert.equal(calcQuestionPoints(1), 100);
  assert.equal(calcQuestionPoints(2), 90);
  assert.equal(calcQuestionPoints(5), 60);
  assert.equal(calcQuestionPoints(12), 60);
});

test('LEVEL_3_DATA has 10 valid multiplication questions with solvable Triplets', () => {
  assert.equal(LEVEL_3_DATA.questions.length, 10);
  for (const q of LEVEL_3_DATA.questions) {
    const validated = validateAndNormalizeCards(q.cards);
    assert.equal(validated.error, undefined, `Q${q.question_number}: ${validated.error}`);
    const evalRes = evaluateStorySlots(
      [validated.cards[0], validated.cards[1], validated.cards[2]],
      q.target_equation
    );
    assert.equal(evalRes.isCorrect, true, `Q${q.question_number}: ${evalRes.feedback}`);
  }
});

test('shouldAutoStartTutorial only triggers for unseen students', () => {
  assert.equal(shouldAutoStartTutorial({ role: 'student', tutorialSeen: false }), true);
  assert.equal(shouldAutoStartTutorial({ role: 'student', tutorialSeen: true }), false);
  assert.equal(shouldAutoStartTutorial({ role: 'teacher', tutorialSeen: false }), false);
  assert.equal(shouldAutoStartTutorial({ role: 'admin', tutorialSeen: false }), false);
  assert.equal(shouldAutoStartTutorial(null), false);
});
