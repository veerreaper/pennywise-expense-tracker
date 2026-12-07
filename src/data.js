export const EXPENSES_KEY = 'pennywise-expenses';
export const BUDGET_KEY = 'pennywise-budget';
export const MAX_EXPENSES = 10000;
export const MAX_AMOUNT = 1_000_000_000;
export const categories = ['Food & drink', 'Shopping', 'Transport', 'Home', 'Health', 'Entertainment', 'Other'];

export function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, date] = value.split('-').map(Number);
  const parsed = new Date(year, month - 1, date);
  return parsed.getFullYear() === year && parsed.getMonth() === month - 1 && parsed.getDate() === date;
}

export function validateExpense(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const { id, name, category, amount, date } = value;
  if (typeof id !== 'string' || !id.trim() || id.length > 100) return null;
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 80) return null;
  if (!categories.includes(category)) return null;
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) return null;
  if (!isValidDate(date)) return null;
  return { id: id.trim(), name: name.trim(), category, amount, date };
}

export function validateExpenses(value) {
  if (!Array.isArray(value) || value.length > MAX_EXPENSES) return null;
  const normalized = value.map(validateExpense);
  if (normalized.some(item => item === null)) return null;
  if (new Set(normalized.map(item => item.id)).size !== normalized.length) return null;
  return normalized;
}

export function validateBudget(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= MAX_AMOUNT ? value : null;
}

export function loadExpenses(storage, fallback) {
  let raw;
  try { raw = storage.getItem(EXPENSES_KEY); } catch { return { value: fallback, status: 'unavailable' }; }
  if (raw === null) return { value: fallback, status: 'missing' };
  try { const value = validateExpenses(JSON.parse(raw)); return value ? { value, status: 'ok' } : { value: fallback, status: 'invalid' }; }
  catch { return { value: fallback, status: 'invalid' }; }
}

export function loadBudget(storage, fallback) {
  let raw;
  try { raw = storage.getItem(BUDGET_KEY); } catch { return { value: fallback, status: 'unavailable' }; }
  if (raw === null) return { value: fallback, status: 'missing' };
  try { const value = validateBudget(JSON.parse(raw)); return value ? { value, status: 'ok' } : { value: fallback, status: 'invalid' }; }
  catch { return { value: fallback, status: 'invalid' }; }
}

export function saveValue(storage, key, value) {
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function saveAll(storage, expenses, budget) {
  if (!validateExpenses(expenses) || validateBudget(budget) === null) return false;
  let oldExpenses;
  let oldBudget;
  try {
    oldExpenses = storage.getItem(EXPENSES_KEY);
    oldBudget = storage.getItem(BUDGET_KEY);
    storage.setItem(EXPENSES_KEY, JSON.stringify(expenses));
    storage.setItem(BUDGET_KEY, JSON.stringify(budget));
    return true;
  } catch {
    try {
      if (oldExpenses === null) storage.removeItem(EXPENSES_KEY); else if (oldExpenses !== undefined) storage.setItem(EXPENSES_KEY, oldExpenses);
      if (oldBudget === null) storage.removeItem(BUDGET_KEY); else if (oldBudget !== undefined) storage.setItem(BUDGET_KEY, oldBudget);
    } catch { /* Preserve the original storage error; callers keep in-memory data unchanged. */ }
    return false;
  }
}

export function parseBackup(text) {
  let backup;
  try { backup = JSON.parse(text); } catch { throw new Error('This file is not valid JSON.'); }
  if (!backup || backup.format !== 'pennywise-backup' || backup.version !== 1) throw new Error('This is not a supported Pennywise backup.');
  const expenses = validateExpenses(backup.expenses);
  const budget = validateBudget(backup.budget);
  if (!expenses || budget === null) throw new Error('The backup contains invalid or unsupported data. Your current data was not changed.');
  return { expenses, budget };
}

export function makeBackup(expenses, budget) {
  return { format: 'pennywise-backup', version: 1, exportedAt: new Date().toISOString(), expenses, budget };
}
