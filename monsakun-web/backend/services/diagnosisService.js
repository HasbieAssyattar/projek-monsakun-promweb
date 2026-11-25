function parseTargetEquation(equation) {
  const match = String(equation || '').match(/(\d+)\s*([+\-])\s*(\d+)/);
  if (!match) return null;

  return {
    initialQty: Number(match[1]),
    operator: match[2] === '+' ? 'ADD' : 'SUBTRACT',
    changeQty: Number(match[3]),
  };
}

function buildResult(isCorrect, text) {
  return { isCorrect, feedback: text, message: text };
}

function diagnoseTriplet(level, orderedCards) {
  const [slot1, slot2, slot3] = orderedCards;

  if (!slot1 || !slot2 || !slot3) {
    return buildResult(false, 'Kartu tidak valid untuk level ini.');
  }

  if (slot1.card_role !== 'INITIAL') {
    return buildResult(
      false,
      'Slot 1 belum tepat: mulailah cerita dengan kalimat yang menjelaskan keadaan awal.'
    );
  }

  if (slot2.card_role !== 'CHANGE') {
    return buildResult(
      false,
      'Slot 2 belum tepat: bagian tengah harus berisi kejadian perubahan jumlah.'
    );
  }

  if (slot3.card_role !== 'QUESTION') {
    return buildResult(
      false,
      'Slot 3 belum tepat: akhiri soal cerita dengan kalimat pertanyaan.'
    );
  }

  if (
    slot1.object_name !== slot2.object_name ||
    slot2.object_name !== slot3.object_name
  ) {
    const mismatch =
      slot1.object_name !== slot2.object_name
        ? slot2.object_name
        : slot3.object_name;
    return buildResult(
      false,
      `Objek cerita tidak konsisten: kamu mencampur “${slot1.object_name}” dengan “${mismatch}”.`
    );
  }

  const parsed = parseTargetEquation(level.target_equation);
  if (parsed) {
    if (slot2.operation !== parsed.operator) {
      const expectedLabel =
        parsed.operator === 'ADD' ? 'penambahan (+)' : 'pengurangan (-)';
      return buildResult(
        false,
        `Operasi cerita belum sesuai: rumus ${level.target_equation} membutuhkan kejadian ${expectedLabel}.`
      );
    }

    if (
      slot1.quantity === parsed.changeQty &&
      slot2.quantity === parsed.initialQty &&
      parsed.initialQty !== parsed.changeQty
    ) {
      return buildResult(
        false,
        `Urutan angka terbalik: sesuai rumus ${level.target_equation}, keadaan awal harus berjumlah ${parsed.initialQty}.`
      );
    }

    if (
      slot1.quantity !== parsed.initialQty ||
      slot2.quantity !== parsed.changeQty
    ) {
      return buildResult(
        false,
        `Angka pada kartu belum sesuai dengan rumus target (${level.target_equation}).`
      );
    }
  }

  return buildResult(
    true,
    `Tepat sekali! Susunan soal ceritamu sudah logis dan sesuai dengan rumus ${level.target_equation}.`
  );
}

module.exports = { parseTargetEquation, diagnoseTriplet };
