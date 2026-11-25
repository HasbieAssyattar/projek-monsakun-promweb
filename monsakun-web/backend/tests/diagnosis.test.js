const test = require('node:test');
const assert = require('node:assert/strict');
const { parseTargetEquation, diagnoseTriplet } = require('../services/diagnosisService');
const seedData = require('../data/seedData');

test('parseTargetEquation parses addition and subtraction', () => {
  assert.deepEqual(parseTargetEquation('3 + 4 = 7'), {
    initialQty: 3,
    operator: 'ADD',
    changeQty: 4,
  });
  assert.deepEqual(parseTargetEquation('12 - 5 = 7'), {
    initialQty: 12,
    operator: 'SUBTRACT',
    changeQty: 5,
  });
});

test('diagnoseTriplet accepts valid addition triplet', () => {
  const level = seedData.levels[0];
  const cards = [seedData.cards[0], seedData.cards[1], seedData.cards[2]];
  const res = diagnoseTriplet(level, cards);
  assert.equal(res.isCorrect, true);
});

test('diagnoseTriplet accepts valid subtraction triplet (Level 2)', () => {
  const level = seedData.levels[1];
  const cards = [
    seedData.cards.find((c) => c.id === 7),
    seedData.cards.find((c) => c.id === 8),
    seedData.cards.find((c) => c.id === 9),
  ];
  const res = diagnoseTriplet(level, cards);
  assert.equal(res.isCorrect, true);
});

test('diagnoseTriplet detects swapped numbers and wrong operation', () => {
  const level1 = seedData.levels[0];
  const swapped = [
    seedData.cards.find((c) => c.id === 4),
    { ...seedData.cards[1], quantity: 3 },
    seedData.cards[2],
  ];
  const resSwapped = diagnoseTriplet(level1, swapped);
  assert.equal(resSwapped.isCorrect, false);
  assert.match(resSwapped.feedback, /terbalik/i);

  const wrongOp = [
    seedData.cards[0],
    seedData.cards.find((c) => c.id === 6),
    seedData.cards[2],
  ];
  const resWrongOp = diagnoseTriplet(level1, wrongOp);
  assert.equal(resWrongOp.isCorrect, false);
  assert.match(resWrongOp.feedback, /penambahan/i);
});
