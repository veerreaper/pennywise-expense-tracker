import test from 'node:test';
import assert from 'node:assert/strict';
import { BUDGET_KEY, EXPENSES_KEY, loadBudget, loadExpenses, makeBackup, parseBackup, saveAll, saveValue, validateExpense, validateExpenses } from '../src/data.js';

const expense = { id: 'e1', name: 'Lunch', category: 'Food & drink', amount: 12.5, date: '2026-12-01' };
function makeStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    getItem(key) { return values.has(key) ? values.get(key) : null; },
    setItem(key, value) { values.set(key, String(value)); },
    removeItem(key) { values.delete(key); },
  };
}

test('accepts valid expenses and trims user-entered descriptions', () => {
  assert.deepEqual(validateExpense({ ...expense, name: '  Lunch  ' }), { ...expense, name: 'Lunch' });
});

test('rejects invalid amounts, dates, categories, oversized names, and duplicate ids', () => {
  assert.equal(validateExpense({ ...expense, amount: Infinity }), null);
  assert.equal(validateExpense({ ...expense, amount: 0 }), null);
  assert.equal(validateExpense({ ...expense, date: '2026-02-30' }), null);
  assert.equal(validateExpense({ ...expense, category: 'Bank password' }), null);
  assert.equal(validateExpense({ ...expense, name: 'x'.repeat(81) }), null);
  assert.equal(validateExpenses([expense, expense]), null);
});

test('uses safe defaults and preserves malformed stored bytes', () => {
  const raw = '{broken json';
  const storage = makeStorage({ [EXPENSES_KEY]: raw, [BUDGET_KEY]: 'null' });
  assert.deepEqual(loadExpenses(storage, [expense]), { value: [expense], status: 'invalid' });
  assert.deepEqual(loadBudget(storage, 2400), { value: 2400, status: 'invalid' });
  assert.equal(storage.getItem(EXPENSES_KEY), raw);
});

test('exports and imports a validated, versioned backup', () => {
  const backup = makeBackup([expense], 900);
  assert.deepEqual(parseBackup(JSON.stringify(backup)), { expenses: [expense], budget: 900 });
  assert.throws(() => parseBackup('{'), /valid JSON/);
  assert.throws(() => parseBackup(JSON.stringify({ ...backup, version: 2 })), /supported/);
  assert.throws(() => parseBackup(JSON.stringify({ ...backup, expenses: [{ ...expense, amount: -8 }] })), /invalid/);
});

test('saves validated data and leaves state unchanged when storage fails', () => {
  const storage = makeStorage();
  assert.equal(saveValue(storage, EXPENSES_KEY, [expense]), true);
  assert.equal(saveAll(storage, [expense], 900), true);
  const before = [...storage.values];
  const failingStorage = {
    ...storage,
    getItem: storage.getItem.bind(storage),
    removeItem: storage.removeItem.bind(storage),
    setItem(key, value) { if (key === BUDGET_KEY) throw new Error('quota'); storage.setItem(key, value); },
  };
  assert.equal(saveAll(failingStorage, [], 800), false);
  assert.deepEqual([...storage.values], before);
  assert.equal(saveValue({ setItem() { throw new Error('quota'); } }, EXPENSES_KEY, []), false);
});
