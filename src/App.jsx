import { useMemo, useRef, useState } from 'react';
import { Bar } from 'react-chartjs-2';
import { Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip } from 'chart.js';
import { ArrowDownLeft, ArrowUpRight, CalendarDays, ChevronDown, CircleHelp, Coffee, CreditCard, Download, Ellipsis, Filter, Plus, Search, ShoppingBag, Sparkles, Upload, Wallet, X } from 'lucide-react';
import { BUDGET_KEY, EXPENSES_KEY, categories, loadBudget, loadExpenses, makeBackup, parseBackup, saveAll, saveValue, validateExpense, validateBudget } from './data.js';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip);

const colors = { 'Food & drink': '#d1a76e', Shopping: '#a79adc', Transport: '#70b7a4', Home: '#df8b78', Health: '#85a9d9', Entertainment: '#dd8caa', Other: '#a8aaa4' };
const seed = [
  { id: 'a1', name: 'Sunday brunch', category: 'Food & drink', amount: 28.5, date: day(-1) },
  { id: 'a2', name: 'Metro card', category: 'Transport', amount: 18, date: day(-1) },
  { id: 'a3', name: 'Weekly groceries', category: 'Home', amount: 64.2, date: day(-2) },
  { id: 'a4', name: 'New running shoes', category: 'Shopping', amount: 89, date: day(-3) },
  { id: 'a5', name: 'Coffee with Maya', category: 'Food & drink', amount: 12.75, date: day(-4) },
  { id: 'a6', name: 'Cinema tickets', category: 'Entertainment', amount: 32, date: day(-5) },
];
function day(offset) { const d = new Date(); d.setDate(d.getDate() + offset); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
const money = (n) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
const iconFor = (category) => category === 'Transport' ? <ArrowUpRight size={17} /> : category === 'Shopping' ? <ShoppingBag size={17} /> : category === 'Food & drink' ? <Coffee size={17} /> : <CreditCard size={17} />;

export default function App() {
  const [initialStorage] = useState(() => { let storage; try { storage = window.localStorage; } catch { storage = null; } return { expenses: loadExpenses(storage, seed), budget: loadBudget(storage, 2400) }; });
  const [expenses, setExpenses] = useState(initialStorage.expenses.value);
  const [budget, setBudget] = useState(initialStorage.budget.value);
  const [filter, setFilter] = useState('All expenses');
  const [query, setQuery] = useState('');
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ name: '', amount: '', category: 'Food & drink', date: day(0) });
  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState(String(budget));
  const [corrupt, setCorrupt] = useState({ expenses: initialStorage.expenses.status === 'invalid', budget: initialStorage.budget.status === 'invalid' });
  const [notice, setNotice] = useState(() => [initialStorage.expenses.status, initialStorage.budget.status].some(s => s === 'invalid' || s === 'unavailable') ? 'Saved data could not be read. Its original browser copy was left untouched.' : '');
  const fileInput = useRef(null);
  const now = new Date();
  const monthName = now.toLocaleString('en-US', { month: 'long' });
  const monthExpenses = expenses.filter(e => { const d = new Date(`${e.date}T12:00:00`); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); });
  const spent = monthExpenses.reduce((sum, e) => sum + Number(e.amount), 0);
  const remaining = Math.max(budget - spent, 0);
  const previous = expenses.filter(e => { const d = new Date(`${e.date}T12:00:00`); return d.getMonth() === (now.getMonth() + 11) % 12 && d.getFullYear() === (now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear()); }).reduce((s, e) => s + Number(e.amount), 0);
  const change = previous ? Math.round(((spent - previous) / previous) * 100) : 0;
  const dailyBudget = budget / new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const dailyAverage = spent / Math.max(now.getDate(), 1);

  const visibleExpenses = useMemo(() => expenses.filter(e => {
    const matchesFilter = filter === 'All expenses' || e.category === filter;
    const matchesQuery = `${e.name} ${e.category}`.toLowerCase().includes(query.toLowerCase());
    return matchesFilter && matchesQuery;
  }).sort((a, b) => b.date.localeCompare(a.date)), [expenses, filter, query]);

  const weekly = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (6 - i));
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return { label: d.toLocaleDateString('en-US', { weekday: 'short' }), total: expenses.filter(e => e.date === key).reduce((s, e) => s + Number(e.amount), 0) };
  });
  const data = { labels: weekly.map(x => x.label), datasets: [{ data: weekly.map(x => x.total), backgroundColor: weekly.map((x, i) => i === 6 ? '#637a62' : '#dfe5dc'), hoverBackgroundColor: '#81947e', borderRadius: 8, borderSkipped: false, barPercentage: 0.55 }] };
  const chartOptions = { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { displayColors: false, callbacks: { label: (ctx) => money(ctx.raw) }, backgroundColor: '#252b25', padding: 10, cornerRadius: 9 } }, scales: { x: { grid: { display: false }, border: { display: false }, ticks: { color: '#9a9c95', font: { family: 'DM Sans', size: 11 } } }, y: { display: false, beginAtZero: true, grid: { display: false }, border: { display: false } } } };

  function persist(next) { if (corrupt.expenses) { setNotice('Stored expense data could not be read and remains untouched. Import a valid backup before changing expenses.'); return false; } if (!saveValue(window.localStorage, EXPENSES_KEY, next)) { setNotice('Could not save changes. Your current view is unchanged; export a backup and check browser storage space.'); return false; } setExpenses(next); setNotice(''); return true; }
  function addExpense(event) { event.preventDefault(); const amount = Number(form.amount); const candidate = { ...form, id: crypto.randomUUID(), name: form.name.trim(), amount }; if (!validateExpense(candidate)) { setNotice('Check the description, date, category, and amount, then try again.'); return; } if (persist([candidate, ...expenses])) { setForm({ name: '', amount: '', category: 'Food & drink', date: day(0) }); setModal(false); } }
  function saveBudget() { const value = Number(budgetDraft); if (validateBudget(value) === null) { setNotice('Enter a monthly budget greater than $0 and no more than $1 billion.'); return; } if (corrupt.budget) { setNotice('Stored budget data could not be read and remains untouched. Import a valid backup before changing the budget.'); return; } if (!saveValue(window.localStorage, BUDGET_KEY, value)) { setNotice('Could not save the budget. Your current view is unchanged; check browser storage space.'); return; } setBudget(value); setNotice(''); setEditingBudget(false); }
  function exportBackup() { try { const blob = new Blob([JSON.stringify(makeBackup(expenses, budget), null, 2)], { type: 'application/json' }); const url = URL.createObjectURL(blob); const link = document.createElement('a'); link.href = url; link.download = `pennywise-backup-${day(0)}.json`; link.click(); URL.revokeObjectURL(url); setNotice('Backup downloaded. Keep it somewhere private.'); } catch { setNotice('Backup could not be downloaded. Try another browser.'); } }
  async function importBackup(event) { const file = event.target.files?.[0]; event.target.value = ''; if (!file) return; if (file.size > 5_000_000) { setNotice('Backup file is too large (limit 5 MB).'); return; } try { const incoming = parseBackup(await file.text()); if (!window.confirm(`Replace the current ${expenses.length} expenses and budget with ${incoming.expenses.length} expenses from this backup?`)) return; if (!saveAll(window.localStorage, incoming.expenses, incoming.budget)) { setNotice('Import could not be saved. Your current view is unchanged. Check browser storage space.'); return; } setExpenses(incoming.expenses); setBudget(incoming.budget); setBudgetDraft(String(incoming.budget)); setCorrupt({ expenses: false, budget: false }); setNotice('Backup restored successfully.'); } catch (error) { setNotice(error.message || 'Could not read this backup. Current data was not changed.'); } }

  return <div className="app-shell">
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark"><Wallet size={18} /></span><span>pennywise</span></div>
      <div className="workspace-label">WORKSPACE</div>
      <button className="nav-item active"><span className="nav-icon"><span className="overview-glyph">▦</span></span>Overview</button>
      <button className="nav-item" onClick={() => document.getElementById('transactions')?.scrollIntoView({ behavior: 'smooth' })}><span className="nav-icon"><ArrowDownLeft size={17} /></span>Transactions</button>
      <button className="nav-item" onClick={() => setEditingBudget(true)}><span className="nav-icon"><Sparkles size={17} /></span>Budgets<span className="nav-badge">1</span></button>
      <div className="side-divider" />
      <div className="workspace-label">YOUR SPACE</div>
      <div className="space-card"><div className="avatar">J</div><div className="space-meta"><b>Jordan Lee</b><span>Personal account</span></div><ChevronDown size={15} /></div>
      <div className="sidebar-bottom"><div className="privacy-note"><span className="privacy-dot"/><span>Your data stays<br/>on this device.</span></div><button className="help-link"><CircleHelp size={16}/>Help & feedback</button></div>
    </aside>

    <main className="main-content">
      <header className="topbar"><div className="breadcrumb">Your space <span>/</span> <b>Overview</b></div><div className="topbar-right"><span className="today-label"><CalendarDays size={15}/>{now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span><button className="avatar small">J</button></div></header>
      <div className="page-wrap">
        <section className="page-heading"><div><div className="eyebrow">{now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).toUpperCase()}</div><h1>Good morning, Jordan <span className="wave">✳</span></h1><p className="subtitle">Here's what's happening with your money.</p></div><button className="primary-btn" onClick={() => setModal(true)}><Plus size={17}/>Add expense</button></section>

        <section className="stats-grid">
          <article className="stat-card"><div className="stat-top"><span className="stat-label">Total spent</span><span className="stat-icon green"><ArrowUpRight size={17}/></span></div><div className="stat-value">{money(spent)}</div><div className="stat-foot"><span className={change > 0 ? 'change up' : 'change down'}>{change > 0 ? '↑' : '↓'} {Math.abs(change)}%</span><span>vs. last month</span></div><div className="sparkline"><span style={{height:'32%'}}/><span style={{height:'45%'}}/><span style={{height:'38%'}}/><span style={{height:'62%'}}/><span style={{height:'50%'}}/><span style={{height:'74%'}}/><span style={{height:'55%'}}/><span style={{height:'85%'}}/><span style={{height:'68%'}}/><span style={{height:'100%'}}/></div></article>
          <article className="stat-card"><div className="stat-top"><span className="stat-label">Budget remaining</span><span className="stat-icon lilac"><Wallet size={17}/></span></div><div className="stat-value">{money(remaining)}</div><div className="budget-meter"><div className="meter-track"><span style={{ width: `${Math.min(spent / budget * 100, 100)}%` }}/></div><div className="meter-caption"><span>{Math.round(Math.min(spent / budget * 100, 100))}% used</span><button onClick={() => { setBudgetDraft(String(budget)); setEditingBudget(true); }}>Edit budget</button></div></div></article>
          <article className="stat-card"><div className="stat-top"><span className="stat-label">Daily average</span><span className="stat-icon peach"><CalendarDays size={17}/></span></div><div className="stat-value">{money(dailyAverage)}</div><div className="stat-foot"><span className="muted-dot"/>Based on {now.getDate()} days in {monthName}</div><div className="average-note">{dailyAverage <= dailyBudget ? 'Within' : 'Above'} your <b>{money(dailyBudget)}</b> daily budget</div></article>
        </section>

        <section className="middle-grid"><article className="panel chart-panel"><div className="panel-heading"><div><h2>Spending overview</h2><p>Your spending over the last 7 days</p></div><button className="select-button">This week <ChevronDown size={14}/></button></div><div className="chart-area"><Bar data={data} options={chartOptions}/></div><div className="chart-legend"><span><i/>Daily spend</span><span className="chart-total">{money(weekly.reduce((s, x) => s + x.total, 0))} <small>this week</small></span></div></article>
          <article className="panel budget-panel"><div className="panel-heading"><div><h2>Monthly budget</h2><p>{monthName} {now.getFullYear()}</p></div><button className="icon-button" onClick={() => { setBudgetDraft(String(budget)); setEditingBudget(true); }}><Ellipsis size={19}/></button></div><div className="budget-ring-wrap"><div className="budget-ring" style={{'--progress': `${Math.min(spent / budget * 100, 100)}%`}}><div className="ring-inner"><span>YOU'VE SPENT</span><b>{money(spent)}</b><small>of {money(budget)}</small></div></div></div><div className="budget-summary"><div><span className="summary-dot spent-dot"/>Spent<span>{money(spent)}</span></div><div><span className="summary-dot left-dot"/>Left<span>{money(remaining)}</span></div></div><button className="budget-link" onClick={() => { setBudgetDraft(String(budget)); setEditingBudget(true); }}>Manage budget <ArrowUpRight size={14}/></button></article></section>

        <section className="panel transactions-panel" id="transactions"><div className="transactions-head"><div><h2>Recent transactions</h2><p>A look at where your money went</p></div><div className="backup-actions"><button className="text-link" onClick={exportBackup}><Download size={14}/>Export backup</button><button className="text-link" onClick={() => fileInput.current?.click()}><Upload size={14}/>Import backup</button><input ref={fileInput} className="visually-hidden" type="file" accept="application/json,.json" onChange={importBackup} aria-label="Choose a Pennywise backup" /></div></div>{notice && <div className="notice" role="status">{notice}<button aria-label="Dismiss message" onClick={() => setNotice('')}><X size={14}/></button></div>}<div className="transactions-tools"><div className="tabs">{['All expenses', 'Food & drink', 'Shopping', 'Transport'].map(t => <button key={t} className={filter === t ? 'tab selected' : 'tab'} onClick={() => setFilter(t)}>{t}</button>)}</div><div className="search-box"><Search size={15}/><input placeholder="Search expenses" value={query} onChange={e => setQuery(e.target.value)}/></div><button className="filter-button" aria-label="Toggle other category filter" onClick={() => setFilter(filter === 'All expenses' ? 'Other' : 'All expenses')}><Filter size={15}/></button></div>
          <div className="expense-list">{visibleExpenses.length ? visibleExpenses.slice(0, 8).map(e => <div className="expense-row" key={e.id}><div className="expense-icon" style={{background: `${colors[e.category] || colors.Other}24`, color: colors[e.category] || colors.Other}}>{iconFor(e.category)}</div><div className="expense-name"><b>{e.name}</b><span>{e.category}</span></div><div className="expense-date">{new Date(`${e.date}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</div><div className="expense-amount">−{money(Number(e.amount))}</div><button className="row-delete" aria-label={`Delete ${e.name}`} onClick={() => persist(expenses.filter(x => x.id !== e.id))}><X size={15}/></button></div>) : <div className="empty-state">No expenses found. Add one to get started.</div>}</div>
          <div className="list-footer">Showing <b>{Math.min(visibleExpenses.length, 8)}</b> of <b>{visibleExpenses.length}</b> expenses <span>Stored privately on this device</span></div>
        </section>
        <footer className="footer">Made for a little more clarity <span>·</span> Your finances, your business.</footer>
      </div>
    </main>

    {(modal || editingBudget) && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) { setModal(false); setEditingBudget(false); } }}><div className="modal"><div className="modal-head"><div><div className="modal-kicker">{modal ? 'NEW TRANSACTION' : 'MONTHLY PLAN'}</div><h2>{modal ? 'Add an expense' : 'Set your budget'}</h2></div><button className="icon-button" onClick={() => { setModal(false); setEditingBudget(false); }}><X size={18}/></button></div>{modal ? <form onSubmit={addExpense} className="expense-form"><label>What was it for?<input autoFocus placeholder="e.g. Lunch with friends" value={form.name} onChange={e => setForm({...form, name: e.target.value})} required/></label><div className="form-row"><label>Amount <div className="amount-input"><span>$</span><input type="number" min="0.01" step="0.01" placeholder="0.00" value={form.amount} onChange={e => setForm({...form, amount: e.target.value})} required/></div></label><label>Date<input type="date" value={form.date} onChange={e => setForm({...form, date: e.target.value})} required/></label></div><label>Category<select value={form.category} onChange={e => setForm({...form, category: e.target.value})}>{categories.map(c => <option key={c}>{c}</option>)}</select></label><button className="primary-btn full-btn" type="submit"><Plus size={17}/>Save expense</button></form> : <form className="expense-form" onSubmit={e => { e.preventDefault(); saveBudget(); }}><p className="budget-explainer">Choose a monthly spending limit. Your progress updates as you add expenses.</p><label>Monthly budget<div className="amount-input budget-input"><span>$</span><input autoFocus type="number" min="1" step="1" value={budgetDraft} onChange={e => setBudgetDraft(e.target.value)} required/></div></label><button className="primary-btn full-btn" type="submit">Save budget</button></form>}</div></div>}
  </div>;
}
