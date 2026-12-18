import { useState } from 'react';
import { Trash2, PlusCircle, Pencil } from 'lucide-react';
import type { Portfolio, CashPosition } from '../../types';

function defaultDates() {
  const end = new Date();
  const start = new Date();
  start.setFullYear(end.getFullYear() - 1);
  return {
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
  };
}

const DATES = defaultDates();

interface Props {
  portfolios: Portfolio[];
  selectedPortfolios: string[];
  onTogglePortfolio: (name: string) => void;
  onRun: (startDate: string, endDate: string, fixedValuePerTicker: number | null) => void;
  running: boolean;
  cashPositions: CashPosition[];
  selectedCashIds: string[];
  onToggleCash: (id: string) => void;
  onCreateCash: (pos: Omit<CashPosition, 'id' | 'createdAt' | 'updatedAt' | 'owner'>) => void;
  onDeleteCash: (id: string) => void;
  onUpdateCash: (id: string, updates: Partial<Omit<CashPosition, 'id' | 'createdAt' | 'updatedAt' | 'owner'>>) => void;
  includeDividends: boolean;
  onToggleDividends: () => void;
  dropBoxed: boolean;
  onToggleDropBoxed: () => void;
}

const emptyForm: { type: 'TREASURY' | 'MONEY_MARKET'; label: string; principal: string; annualYieldPct: string; endDate: string } = {
  type: 'TREASURY', label: '', principal: '', annualYieldPct: '', endDate: '',
};

export default function BuyAndHoldConfigPanel({
  portfolios,
  selectedPortfolios,
  onTogglePortfolio,
  onRun,
  running,
  cashPositions,
  selectedCashIds,
  onToggleCash,
  onCreateCash,
  onDeleteCash,
  onUpdateCash,
  includeDividends,
  onToggleDividends,
  dropBoxed,
  onToggleDropBoxed,
}: Props) {
  const [startDate, setStartDate] = useState(DATES.start);
  const [endDate, setEndDate] = useState(DATES.end);
  const [activePeriod, setActivePeriod] = useState<'ytd' | 'last12' | 'last6' | 'last3' | null>('last12');
  const [useFixed, setUseFixed] = useState(false);
  const [fixedValue, setFixedValue] = useState('10000');
  const [showAddForm, setShowAddForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState(emptyForm);
  const [cashBulkState, setCashBulkState] = useState<'all' | 'none' | null>('all');

  const inputCls = 'w-full border border-slate-300 rounded px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400';
  const labelCls = 'text-xs text-slate-500 mb-0.5 block';
  const canRun = startDate && endDate && (selectedPortfolios.length > 0 || selectedCashIds.length > 0) && !running;
  const sortedPortfolios = [...portfolios].sort((a, b) => a.name.localeCompare(b.name));

  function handleRun() {
    const fixedNum = useFixed ? (parseFloat(fixedValue) || 10_000) : null;
    onRun(startDate, endDate, fixedNum);
  }

  function handleSetYTD() {
    const today = new Date();
    setStartDate(`${today.getFullYear()}-01-01`);
    setEndDate(today.toISOString().slice(0, 10));
    setActivePeriod('ytd');
  }

  function handleSetLast12() {
    const end = new Date();
    const start = new Date();
    start.setFullYear(start.getFullYear() - 1);
    setStartDate(start.toISOString().slice(0, 10));
    setEndDate(end.toISOString().slice(0, 10));
    setActivePeriod('last12');
  }

  function handleSetLast6() {
    const end = new Date();
    const start = new Date();
    start.setMonth(start.getMonth() - 6);
    setStartDate(start.toISOString().slice(0, 10));
    setEndDate(end.toISOString().slice(0, 10));
    setActivePeriod('last6');
  }

  function handleSetLast3() {
    const end = new Date();
    const start = new Date();
    start.setMonth(start.getMonth() - 3);
    setStartDate(start.toISOString().slice(0, 10));
    setEndDate(end.toISOString().slice(0, 10));
    setActivePeriod('last3');
  }

  function handleIncludeAll() {
    cashPositions.forEach(cp => { if (cp.id && !selectedCashIds.includes(cp.id)) onToggleCash(cp.id); });
    setCashBulkState('all');
  }

  function handleExcludeAll() {
    cashPositions.forEach(cp => { if (cp.id && selectedCashIds.includes(cp.id)) onToggleCash(cp.id); });
    setCashBulkState('none');
  }

  function handleToggleCashItem(id: string) {
    onToggleCash(id);
    setCashBulkState(null);
  }

  function handleStartEdit(cp: CashPosition) {
    setEditingId(cp.id!);
    setEditForm({
      type: cp.type,
      label: cp.label,
      principal: String(cp.principal),
      annualYieldPct: String(cp.annualYieldPct),
      endDate: cp.endDate ?? '',
    });
    setShowAddForm(false);
  }

  function handleSaveEdit() {
    if (!editingId) return;
    const principal = parseFloat(editForm.principal);
    const annualYieldPct = parseFloat(editForm.annualYieldPct);
    if (!editForm.label.trim() || isNaN(principal) || isNaN(annualYieldPct)) return;
    onUpdateCash(editingId, {
      type: editForm.type,
      label: editForm.label.trim(),
      principal,
      annualYieldPct,
      endDate: editForm.endDate || undefined,
    });
    setEditingId(null);
  }

  function handleSaveCash() {
    const principal = parseFloat(form.principal);
    const annualYieldPct = parseFloat(form.annualYieldPct);
    if (!form.label.trim() || isNaN(principal) || isNaN(annualYieldPct)) return;
    onCreateCash({
      type: form.type,
      label: form.label.trim(),
      principal,
      annualYieldPct,
      endDate: form.endDate || undefined,
      portfolios: [],
    });
    setForm(emptyForm);
    setShowAddForm(false);
  }

  return (
    <div className="bg-slate-800 text-white p-4 rounded-lg flex flex-col gap-3 w-72 flex-shrink-0">
      <h3 className="text-sm font-bold text-sky-300 uppercase tracking-wide">Configuration</h3>

      {/* Portfolios */}
      <div>
        <div className="text-xs text-slate-400 mb-1">Portfolios</div>
        {portfolios.length === 0 ? (
          <div className="text-xs text-slate-500 italic">No portfolios found</div>
        ) : (
          <div className="flex flex-col gap-1.5">
            {sortedPortfolios.map(p => (
              <label key={p.id} className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={selectedPortfolios.includes(p.name)}
                  onChange={() => onTogglePortfolio(p.name)}
                  className="accent-sky-400 w-3.5 h-3.5"
                />
                {p.name}
              </label>
            ))}
          </div>
        )}
      </div>

      {/* Fixed Income / Cash */}
      <div className="border-t border-slate-600 pt-2">
        <div className="flex items-center justify-between mb-1.5">
          <div className="text-xs text-slate-400">Fixed Income / Cash</div>
          <button
            onClick={() => setShowAddForm(v => !v)}
            className="text-sky-400 hover:text-sky-300 transition-colors"
            title="Add position"
          >
            <PlusCircle size={14} />
          </button>
        </div>
        {cashPositions.length > 0 && (
          <div className="flex gap-3 mb-1.5">
            <label className="flex items-center gap-1.5 text-xs text-slate-400 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={cashBulkState === 'all'}
                onChange={handleIncludeAll}
                className="accent-sky-400 w-3.5 h-3.5"
              />
              Include All
            </label>
            <label className="flex items-center gap-1.5 text-xs text-slate-400 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={cashBulkState === 'none'}
                onChange={handleExcludeAll}
                className="accent-sky-400 w-3.5 h-3.5"
              />
              Exclude All
            </label>
          </div>
        )}

        {cashPositions.length === 0 && !showAddForm && (
          <div className="text-xs text-slate-500 italic">No positions yet</div>
        )}

        <div className="flex flex-col gap-1.5">
          {cashPositions.map(cp => (
            <div key={cp.id}>
              {editingId === cp.id ? (
                <div className="flex flex-col gap-1.5 bg-slate-700 rounded p-2">
                  <div>
                    <label className={labelCls}>Type</label>
                    <select
                      value={editForm.type}
                      onChange={e => setEditForm(f => ({ ...f, type: e.target.value as 'TREASURY' | 'MONEY_MARKET' }))}
                      className="w-full border border-slate-500 rounded px-2 py-1 text-xs bg-slate-600 text-white focus:outline-none focus:ring-2 focus:ring-sky-400"
                    >
                      <option value="TREASURY">Treasury</option>
                      <option value="MONEY_MARKET">Money Market</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Label</label>
                    <input
                      type="text"
                      value={editForm.label}
                      onChange={e => setEditForm(f => ({ ...f, label: e.target.value }))}
                      className="w-full border border-slate-500 rounded px-2 py-1 text-xs bg-slate-600 text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400"
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Principal ($)</label>
                    <input
                      type="number"
                      min="0"
                      value={editForm.principal}
                      onChange={e => setEditForm(f => ({ ...f, principal: e.target.value }))}
                      className="w-full border border-slate-500 rounded px-2 py-1 text-xs bg-slate-600 text-white focus:outline-none focus:ring-2 focus:ring-sky-400"
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Annual Yield (%)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={editForm.annualYieldPct}
                      onChange={e => setEditForm(f => ({ ...f, annualYieldPct: e.target.value }))}
                      className="w-full border border-slate-500 rounded px-2 py-1 text-xs bg-slate-600 text-white focus:outline-none focus:ring-2 focus:ring-sky-400"
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Maturity / End Date (optional)</label>
                    <input
                      type="date"
                      value={editForm.endDate}
                      onChange={e => setEditForm(f => ({ ...f, endDate: e.target.value }))}
                      className="w-full border border-slate-500 rounded px-2 py-1 text-xs bg-slate-600 text-white focus:outline-none focus:ring-2 focus:ring-sky-400"
                    />
                  </div>
                  <div className="flex gap-1.5 mt-0.5">
                    <button
                      onClick={handleSaveEdit}
                      className="flex-1 px-2 py-1 bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold rounded transition-colors"
                    >
                      Save
                    </button>
                    <button
                      onClick={() => setEditingId(null)}
                      className="flex-1 px-2 py-1 bg-slate-600 hover:bg-slate-500 text-white text-xs rounded transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={selectedCashIds.includes(cp.id!)}
                    onChange={() => handleToggleCashItem(cp.id!)}
                    className="accent-sky-400 w-3.5 h-3.5 flex-shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="text-xs text-slate-300 truncate">{cp.label}</div>
                    <div className="text-xs text-slate-500">
                      ${cp.principal.toLocaleString()} · {cp.annualYieldPct}%
                      {cp.endDate && <span> · matures {cp.endDate}</span>}
                    </div>
                  </div>
                  <button
                    onClick={() => handleStartEdit(cp)}
                    className="text-slate-500 hover:text-sky-400 transition-colors flex-shrink-0"
                    title="Edit"
                  >
                    <Pencil size={12} />
                  </button>
                  <button
                    onClick={() => onDeleteCash(cp.id!)}
                    className="text-slate-500 hover:text-red-400 transition-colors flex-shrink-0"
                    title="Delete"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>

        {showAddForm && (
          <div className="mt-2 flex flex-col gap-1.5 bg-slate-700 rounded p-2">
            <div>
              <label className={labelCls}>Type</label>
              <select
                value={form.type}
                onChange={e => setForm(f => ({ ...f, type: e.target.value as 'TREASURY' | 'MONEY_MARKET' }))}
                className="w-full border border-slate-500 rounded px-2 py-1 text-xs bg-slate-600 text-white focus:outline-none focus:ring-2 focus:ring-sky-400"
              >
                <option value="TREASURY">Treasury</option>
                <option value="MONEY_MARKET">Money Market</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Label</label>
              <input
                type="text"
                placeholder="e.g. 10Y Treasury"
                value={form.label}
                onChange={e => setForm(f => ({ ...f, label: e.target.value }))}
                className="w-full border border-slate-500 rounded px-2 py-1 text-xs bg-slate-600 text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400"
              />
            </div>
            <div>
              <label className={labelCls}>Principal ($)</label>
              <input
                type="number"
                min="0"
                placeholder="50000"
                value={form.principal}
                onChange={e => setForm(f => ({ ...f, principal: e.target.value }))}
                className="w-full border border-slate-500 rounded px-2 py-1 text-xs bg-slate-600 text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400"
              />
            </div>
            <div>
              <label className={labelCls}>Annual Yield (%)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="4.5"
                value={form.annualYieldPct}
                onChange={e => setForm(f => ({ ...f, annualYieldPct: e.target.value }))}
                className="w-full border border-slate-500 rounded px-2 py-1 text-xs bg-slate-600 text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-400"
              />
            </div>
            <div>
              <label className={labelCls}>Maturity / End Date (optional)</label>
              <input
                type="date"
                value={form.endDate}
                onChange={e => setForm(f => ({ ...f, endDate: e.target.value }))}
                className="w-full border border-slate-500 rounded px-2 py-1 text-xs bg-slate-600 text-white focus:outline-none focus:ring-2 focus:ring-sky-400"
              />
            </div>
            <div className="flex gap-1.5 mt-0.5">
              <button
                onClick={handleSaveCash}
                className="flex-1 px-2 py-1 bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold rounded transition-colors"
              >
                Save
              </button>
              <button
                onClick={() => { setShowAddForm(false); setForm(emptyForm); }}
                className="flex-1 px-2 py-1 bg-slate-600 hover:bg-slate-500 text-white text-xs rounded transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Dates */}
      <div className="border-t border-slate-600 pt-2 flex flex-col gap-1.5">
        <div className="flex gap-1.5">
          <button
            onClick={handleSetYTD}
            className={`flex-1 px-2 py-1 text-xs font-semibold rounded transition-colors ${activePeriod === 'ytd' ? 'bg-sky-600 text-white' : 'bg-slate-700 hover:bg-sky-700 text-slate-300 hover:text-white'}`}
          >
            YTD
          </button>
          <button
            onClick={handleSetLast12}
            className={`flex-1 px-2 py-1 text-xs font-semibold rounded transition-colors ${activePeriod === 'last12' ? 'bg-sky-600 text-white' : 'bg-slate-700 hover:bg-sky-700 text-slate-300 hover:text-white'}`}
          >
            Last 12 Months
          </button>
        </div>
        <div className="flex gap-1.5">
          <button
            onClick={handleSetLast6}
            className={`flex-1 px-2 py-1 text-xs font-semibold rounded transition-colors ${activePeriod === 'last6' ? 'bg-sky-600 text-white' : 'bg-slate-700 hover:bg-sky-700 text-slate-300 hover:text-white'}`}
          >
            Last 6 Months
          </button>
          <button
            onClick={handleSetLast3}
            className={`flex-1 px-2 py-1 text-xs font-semibold rounded transition-colors ${activePeriod === 'last3' ? 'bg-sky-600 text-white' : 'bg-slate-700 hover:bg-sky-700 text-slate-300 hover:text-white'}`}
          >
            Last 3 Months
          </button>
        </div>
        <div>
          <label className={labelCls}>Start Date</label>
          <input type="date" className={inputCls} value={startDate} onChange={e => { setStartDate(e.target.value); setActivePeriod(null); }} />
        </div>
        <div>
          <label className={labelCls}>End Date</label>
          <input type="date" className={inputCls} value={endDate} onChange={e => { setEndDate(e.target.value); setActivePeriod(null); }} />
        </div>
      </div>

      {/* Position Basis */}
      <div className="border-t border-slate-600 pt-2 flex flex-col gap-2">
        <div className="text-xs text-slate-400">Position Basis</div>
        <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={useFixed}
            onChange={e => setUseFixed(e.target.checked)}
            className="accent-sky-400 w-3.5 h-3.5"
          />
          Fixed $ per ticker
        </label>
        {useFixed ? (
          <div>
            <label className={labelCls}>Value per ticker ($)</label>
            <input
              type="number"
              min="1"
              className={inputCls}
              value={fixedValue}
              onChange={e => setFixedValue(e.target.value)}
            />
          </div>
        ) : (
          <p className="text-xs text-slate-500">
            Uses actual share counts from your lots. Cost basis = period start price.
          </p>
        )}
        {!useFixed && (
          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={dropBoxed}
              onChange={onToggleDropBoxed}
              className="accent-sky-400 w-3.5 h-3.5"
            />
            Drop Boxed
          </label>
        )}
      </div>

      {/* Dividends */}
      <div className="border-t border-slate-600 pt-2">
        <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={includeDividends}
            onChange={onToggleDividends}
            className="accent-sky-400 w-3.5 h-3.5"
          />
          Include dividend income
        </label>
      </div>

      <button
        onClick={handleRun}
        disabled={!canRun}
        className="mt-1 px-4 py-2 bg-sky-600 hover:bg-sky-700 disabled:bg-slate-600
                   disabled:cursor-not-allowed text-white font-bold rounded-lg transition-colors text-sm"
      >
        {running ? 'Running…' : (selectedPortfolios.length === 0 && selectedCashIds.length === 0) ? 'Select a Portfolio or Cash' : 'Run Buy & Hold'}
      </button>
    </div>
  );
}
