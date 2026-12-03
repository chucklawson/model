// ============================================
// FILE: src/components/TickerSummarySpreadsheet.tsx
// ============================================

import { useState, useEffect, useMemo } from 'react';
import {
  Eye,
  TrendingUp,
  DollarSign,
  Package,
  Calendar,
  Hash,
  Settings,
  EyeOff,
  ChevronDown,
  Briefcase,
  Building2,
  Percent
} from 'lucide-react';
import type { TickerSummary, Ticker, Portfolio } from '../types';
import ColumnCustomization, { type ColumnConfig } from './ColumnCustomization';
import PortfolioFilter from './PortfolioFilter';
import { loadFromLocalStorage, saveToLocalStorage, STORAGE_KEYS, STORAGE_VERSIONS } from '../utils/localStorage';

interface RegularQuote {
  price: number;
  change: number;
  changesPercentage: number;
}

interface AfterHoursQuote {
  price: number;
  change: number;
  changesPercentage: number;
}

interface Props {
  summaries: TickerSummary[];
  portfolios: Portfolio[];
  selectedPortfolios: string[];
  onPortfolioFilterChange: (selected: string[]) => void;
  onViewDetails: (ticker: string) => void;
  onUpdateTicker: (ticker: Ticker) => Promise<void>;
  regularPrices: Map<string, number>;
  regularQuotes: Map<string, RegularQuote>;
  afterHoursData: Map<string, AfterHoursQuote>;
  isAfterHours: boolean;
}

const DEFAULT_COLUMNS: ColumnConfig[] = [
  { id: 'ticker', label: 'Ticker', icon: TrendingUp, required: true, visible: true },
  { id: 'positionType', label: 'Type', visible: true },
  { id: 'lastPrice', label: 'Last Price', icon: DollarSign, visible: true },
  { id: 'companyName', label: 'Company', icon: Building2, visible: true },
  { id: 'baseYield', label: 'Yield %', icon: Percent, visible: true },
  { id: 'expectedFiveYearGrowth', label: '5-YR GROWTH', icon: TrendingUp, visible: true },
  { id: 'portfolios', label: 'Portfolios', icon: Briefcase, visible: true },
  { id: 'totalShares', label: 'Total Shares', icon: Package, visible: true },
  { id: 'totalCost', label: 'Total Cost', icon: DollarSign, visible: true },
  { id: 'value', label: 'Value', icon: DollarSign, visible: true },
  { id: 'weight', label: 'Weight', icon: Percent, visible: true },
  { id: 'todaysChange', label: "Today's Change", icon: TrendingUp, visible: true },
  { id: 'avgCost', label: 'Avg Cost/Share', icon: DollarSign, visible: true },
  { id: 'lotCount', label: 'Lots', icon: Hash, visible: true },
  { id: 'dateRange', label: 'Date Range', icon: Calendar, visible: true },
  { id: 'actions', label: 'Actions', required: true, visible: true },
];

export default function TickerSummarySpreadsheet({
                                                   summaries,
                                                   portfolios,
                                                   selectedPortfolios,
                                                   onPortfolioFilterChange,
                                                   onViewDetails,
                                                   onUpdateTicker,
                                                   regularPrices,
                                                   regularQuotes,
                                                   afterHoursData,
                                                   isAfterHours,
                                                 }: Props) {
  const [columns, setColumns] = useState<ColumnConfig[]>(DEFAULT_COLUMNS);
  const [showCustomization, setShowCustomization] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState<string | null>(null);
  const [editingCell, setEditingCell] = useState<{
    ticker: string;
    field: 'companyName' | 'baseYield' | 'expectedFiveYearGrowth';
  } | null>(null);
  const [editValue, setEditValue] = useState<string>('');

  // Calculate total portfolio value for weight calculations
  const totalPortfolioValue = useMemo(() => {
    return summaries.reduce((total, summary) => {
      const price = regularPrices.get(summary.ticker);
      if (price) {
        return total + (price * summary.totalShares);
      }
      return total;
    }, 0);
  }, [summaries, regularPrices]);

  // Load column configuration from localStorage on mount
  useEffect(() => {
    interface SavedColumnData {
      id: string;
      visible: boolean;
    }

    const saved = loadFromLocalStorage<SavedColumnData[]>(
      STORAGE_KEYS.TICKER_COLUMNS,
      STORAGE_VERSIONS.TICKER_COLUMNS,
      []
    );

    if (saved && saved.length > 0) {
      // Reconstruct columns from saved data, preserving the saved order
      const reconstructed = saved
        .map(savedCol => {
          const defaultCol = DEFAULT_COLUMNS.find(dc => dc.id === savedCol.id);
          if (!defaultCol) return null;
          return {
            ...defaultCol,
            visible: savedCol.visible,
          };
        })
        .filter((col): col is ColumnConfig => col !== null);

      // Add any new columns from DEFAULT_COLUMNS that weren't in saved data
      // Append them at the end with default visibility
      const savedIds = new Set(saved.map(s => s.id));
      const newColumns = DEFAULT_COLUMNS.filter(dc => !savedIds.has(dc.id));

      const finalColumns = [...reconstructed, ...newColumns];

      setColumns(finalColumns);
    }
  }, []);

  const visibleColumns = columns.filter(col => col.visible);
  const visibleColSpan = visibleColumns.length;

  // Sort summaries by ticker symbol alphabetically
  const sortedSummaries = [...summaries].sort((a, b) =>
    a.ticker.localeCompare(b.ticker)
  );

  // Filter out watchlist entries (0 shares or 0 cost) when viewing all portfolios
  // Note: Empty selectedPortfolios array means "All portfolios" view
  const isViewingAllPortfolios = selectedPortfolios.length === 0;
  const filteredSummaries = isViewingAllPortfolios
    ? sortedSummaries.filter(s => s.totalShares > 0 && s.totalCost > 0)
    : sortedSummaries;

  const toggleColumnVisibility = (columnId: string) => {
    setColumns(prev =>
      prev.map(col =>
        col.id === columnId && !col.required ? { ...col, visible: !col.visible } : col
      )
    );
    setDropdownOpen(null);
  };

  const handleSaveEdit = async (ticker: string, field: 'companyName' | 'baseYield' | 'expectedFiveYearGrowth') => {
    try {
      const summary = summaries.find(s => s.ticker === ticker);
      if (!summary) return;

      const updatedTicker: Ticker = {
        id: '', // Will be set by handleUpdateTicker
        symbol: ticker,
        companyName: field === 'companyName' ? editValue : summary.companyName ?? '',
        baseYield: field === 'baseYield' ? parseFloat(editValue) || 0 : summary.baseYield,
        expectedFiveYearGrowth: field === 'expectedFiveYearGrowth' ? parseFloat(editValue) || 0 : summary.expectedFiveYearGrowth,
      };

      await onUpdateTicker(updatedTicker);
      setEditingCell(null);
    } catch (err) {
      console.error('Error saving ticker edit:', err);
      alert('Failed to save changes');
    }
  };

  const renderCellContent = (colId: string, summary: TickerSummary) => {
    switch (colId) {
      case 'ticker':
        return (
          <span
            onClick={(e) => {
              e.stopPropagation();
              onViewDetails(summary.ticker);
            }}
            className="font-bold text-blue-600 text-base cursor-pointer hover:underline"
          >
            {summary.ticker}
          </span>
        );

      case 'positionType':
        return summary.positionType === 'short' ? (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-700 border border-red-300">
            SHORT
          </span>
        ) : (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-green-100 text-green-700 border border-green-300">
            LONG
          </span>
        );

      case 'lastPrice': {
        const regularPrice = regularPrices.get(summary.ticker);
        const regularQuote = regularQuotes.get(summary.ticker);
        const ahQuote = afterHoursData.get(summary.ticker);
        const showAfterHours = isAfterHours && ahQuote;

        return (
          <div className="flex flex-col gap-0.5">
            {/* During regular hours: show current price without day's gain/loss */}
            {!showAfterHours && regularPrice && (
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-slate-700 text-sm">
                  ${regularPrice.toFixed(2)}
                </span>
              </div>
            )}

            {/* During after-hours: show closing price with day's gain/loss */}
            {showAfterHours && (
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-slate-700 text-sm">
                  ${regularPrice ? regularPrice.toFixed(2) : '—'}
                </span>
                {regularQuote && (
                  <>
                    <span className={`font-mono font-semibold text-xs ${
                      regularQuote.change >= 0 ? 'text-green-600' : 'text-red-600'
                    }`}>
                      {regularQuote.change >= 0 ? '+' : ''}${regularQuote.change.toFixed(2)}
                    </span>
                    <span className={`font-mono font-semibold text-xs ${
                      regularQuote.changesPercentage >= 0 ? 'text-green-600' : 'text-red-600'
                    }`}>
                      ({regularQuote.changesPercentage >= 0 ? '+' : ''}{regularQuote.changesPercentage.toFixed(2)}%)
                    </span>
                  </>
                )}
              </div>
            )}

            {/* After-Hours Data (when market is closed) */}
            {showAfterHours && (
              <div className="text-xs space-y-0.5">
                <div className="text-slate-500 font-semibold">After Hours:</div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono font-bold text-slate-700">
                    ${ahQuote.price.toFixed(2)}
                  </span>
                  <span className={`font-mono font-semibold ${
                    ahQuote.change >= 0 ? 'text-green-600' : 'text-red-600'
                  }`}>
                    {ahQuote.change >= 0 ? '+' : ''}${ahQuote.change.toFixed(2)}
                  </span>
                  <span className={`font-mono font-semibold ${
                    ahQuote.changesPercentage >= 0 ? 'text-green-600' : 'text-red-600'
                  }`}>
                    ({ahQuote.changesPercentage >= 0 ? '+' : ''}{ahQuote.changesPercentage.toFixed(2)}%)
                  </span>
                </div>
              </div>
            )}

            {/* Today's Change (during market hours) */}
            {!isAfterHours && regularQuote && (
              <div className="text-xs">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`font-mono font-semibold ${
                    regularQuote.change >= 0 ? 'text-green-600' : 'text-red-600'
                  }`}>
                    {regularQuote.change >= 0 ? '+' : ''}${regularQuote.change.toFixed(2)}
                  </span>
                  <span className={`font-mono font-semibold ${
                    regularQuote.changesPercentage >= 0 ? 'text-green-600' : 'text-red-600'
                  }`}>
                    ({regularQuote.changesPercentage >= 0 ? '+' : ''}{regularQuote.changesPercentage.toFixed(2)}%)
                  </span>
                </div>
              </div>
            )}
          </div>
        );
      }

      case 'companyName': {
        const isEditingCompany = editingCell?.ticker === summary.ticker &&
                                 editingCell?.field === 'companyName';

        if (isEditingCompany) {
          return (
            <input
              type="text"
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              onBlur={() => handleSaveEdit(summary.ticker, 'companyName')}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSaveEdit(summary.ticker, 'companyName');
                if (e.key === 'Escape') setEditingCell(null);
              }}
              autoFocus
              className="w-full px-2 py-1 border-2 border-blue-500 rounded focus:outline-none"
              onClick={(e) => e.stopPropagation()}
            />
          );
        }

        return (
          <div
            onClick={(e) => {
              e.stopPropagation();
              setEditingCell({ ticker: summary.ticker, field: 'companyName' });
              setEditValue(summary.companyName ?? '');
            }}
            className="cursor-text hover:bg-blue-50 px-2 py-1 rounded min-h-[28px] transition-colors"
            title="Click to edit company name"
          >
            {summary.companyName || (
              <span className="text-slate-400 italic text-sm">Add name...</span>
            )}
          </div>
        );
      }

      case 'baseYield': {
        const isEditingYield = editingCell?.ticker === summary.ticker &&
                               editingCell?.field === 'baseYield';

        if (isEditingYield) {
          return (
            <div className="relative">
              <input
                type="number"
                step="0.01"
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                onBlur={() => handleSaveEdit(summary.ticker, 'baseYield')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveEdit(summary.ticker, 'baseYield');
                  if (e.key === 'Escape') setEditingCell(null);
                }}
                autoFocus
                className="w-20 px-2 py-1 border-2 border-blue-500 rounded focus:outline-none pr-6"
                onClick={(e) => e.stopPropagation()}
              />
              <span className="absolute right-2 top-1 text-slate-500">%</span>
            </div>
          );
        }

        return (
          <div
            onClick={(e) => {
              e.stopPropagation();
              setEditingCell({ ticker: summary.ticker, field: 'baseYield' });
              setEditValue(summary.baseYield.toString());
            }}
            className="cursor-text hover:bg-blue-50 px-2 py-1 rounded font-mono transition-colors"
            title="Click to edit base yield"
          >
            {summary.baseYield.toFixed(2)}%
          </div>
        );
      }

      case 'expectedFiveYearGrowth': {
        const isEditingGrowth = editingCell?.ticker === summary.ticker &&
                                editingCell?.field === 'expectedFiveYearGrowth';

        if (isEditingGrowth) {
          return (
            <div className="relative">
              <input
                type="number"
                step="0.01"
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                onBlur={() => handleSaveEdit(summary.ticker, 'expectedFiveYearGrowth')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveEdit(summary.ticker, 'expectedFiveYearGrowth');
                  if (e.key === 'Escape') setEditingCell(null);
                }}
                autoFocus
                className="w-20 px-2 py-1 border-2 border-blue-500 rounded focus:outline-none pr-6"
                onClick={(e) => e.stopPropagation()}
              />
              <span className="absolute right-2 top-1 text-slate-500">%</span>
            </div>
          );
        }

        return (
          <div
            onClick={(e) => {
              e.stopPropagation();
              setEditingCell({ ticker: summary.ticker, field: 'expectedFiveYearGrowth' });
              setEditValue(summary.expectedFiveYearGrowth.toString());
            }}
            className="cursor-text hover:bg-blue-50 px-2 py-1 rounded font-mono transition-colors"
            title="Click to edit expected 5-year growth"
          >
            {summary.expectedFiveYearGrowth.toFixed(2)}%
          </div>
        );
      }

      case 'portfolios': {
        const portfolioCount = summary.portfolios.length;
        const portfolioList = summary.portfolios.join(', ');

        return (
          <div className="group relative">
            <span className="inline-flex items-center gap-1 px-3 py-1 bg-purple-100 text-purple-700 rounded-full text-sm font-semibold cursor-help">
              <Briefcase size={14} />
              {portfolioCount} {portfolioCount === 1 ? 'Portfolio' : 'Portfolios'}
            </span>

            {/* Tooltip */}
            <div className="invisible group-hover:visible absolute z-10 bottom-full left-1/2 transform -translate-x-1/2 mb-2 px-3 py-2 bg-slate-800 text-white text-xs rounded-lg shadow-lg whitespace-nowrap">
              {portfolioList}
              <div className="absolute top-full left-1/2 transform -translate-x-1/2 border-4 border-transparent border-t-slate-800"></div>
            </div>
          </div>
        );
      }
      case 'totalShares':
        return <span className="text-slate-700 font-semibold text-sm">{summary.totalShares.toLocaleString()}</span>;
      case 'totalCost':
        return summary.positionType === 'short'
          ? <span className="font-bold text-orange-600 text-sm">${summary.totalCost.toFixed(2)} <span className="text-xs font-normal text-slate-500">(proceeds)</span></span>
          : <span className="font-bold text-green-600 text-sm">${summary.totalCost.toFixed(2)}</span>;
      case 'value': {
        const regularPrice = regularPrices.get(summary.ticker);
        if (!regularPrice) {
          return <span className="text-slate-400 text-sm">—</span>;
        }
        const value = regularPrice * summary.totalShares;
        if (summary.positionType === 'short') {
          return <span className="font-bold text-slate-600 text-sm">${value.toFixed(2)} <span className="text-xs font-normal text-slate-500">(cover)</span></span>;
        }
        return <span className="font-bold text-blue-600 text-sm">${value.toFixed(2)}</span>;
      }
      case 'weight': {
        const regularPrice = regularPrices.get(summary.ticker);
        if (!regularPrice || totalPortfolioValue === 0) {
          return <span className="text-slate-400 text-sm">—</span>;
        }
        const value = regularPrice * summary.totalShares;
        const weight = (value / totalPortfolioValue) * 100;
        return <span className="font-semibold text-purple-600 text-sm">{weight.toFixed(2)}%</span>;
      }
      case 'todaysChange': {
        const regularQuote = regularQuotes.get(summary.ticker);
        if (!regularQuote) {
          return <span className="text-slate-400 text-sm">—</span>;
        }

        // For short positions, rising price = loss; falling price = gain
        const changeSign = summary.positionType === 'short' ? -1 : 1;
        const priorShares = summary.totalShares - summary.todayShares;
        // Prior shares: use market's day change from previous close
        // Today's shares: use change from actual entry price
        const todaysChangeInDollars = (
          (regularQuote.change * priorShares) +
          (summary.todayShares > 0 ? (regularQuote.price - summary.todayAvgCost) * summary.todayShares : 0)
        ) * changeSign;
        const isPositive = todaysChangeInDollars >= 0;

        return (
          <span className={`font-bold text-sm ${isPositive ? 'text-green-600' : 'text-red-600'}`}>
            {isPositive ? '+' : ''}${todaysChangeInDollars.toFixed(2)}
          </span>
        );
      }
      case 'avgCost':
        return <span className="text-slate-700 font-mono font-semibold">${summary.averageCostPerShare.toFixed(2)}</span>;
      case 'lotCount':
        return <span className="text-slate-600 font-semibold">{summary.lotCount}</span>;
      case 'dateRange': {
        const startDate = new Date(summary.earliestPurchase).toLocaleDateString('en-US', {
          month: 'numeric',
          day: 'numeric',
          year: '2-digit'
        });
        const endDate = new Date(summary.latestPurchase).toLocaleDateString('en-US', {
          month: 'numeric',
          day: 'numeric',
          year: '2-digit'
        });
        return (
          <span className="text-slate-600 text-xs whitespace-nowrap">
            {startDate} - {endDate}
          </span>
        );
      }
      case 'actions':
        return (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onViewDetails(summary.ticker);
            }}
            className="inline-flex items-center gap-1 px-2 py-1 bg-blue-600 text-white rounded hover:bg-blue-700 transition-all font-medium shadow-sm text-xs"
          >
            <Eye size={14} />
            Details
          </button>
        );
      default:
        return null;
    }
  };

  return (
    <>
      <div className="overflow-x-auto">
        <div className="flex justify-between items-center py-1 gap-2 flex-nowrap min-w-max">
          <h2 className="text-sm font-semibold text-slate-800 flex items-center gap-0.5 leading-none whitespace-nowrap flex-shrink-0">
            <TrendingUp size={12} className="text-blue-600 flex-shrink-0" />
            <span className="leading-none">Ticker Summary</span>
          </h2>
          <button
            onClick={() => setShowCustomization(true)}
            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-slate-100 text-slate-700 rounded hover:bg-slate-200 transition-colors font-medium border border-slate-300 text-xs leading-none whitespace-nowrap flex-shrink-0"
          >
            <Settings size={12} className="flex-shrink-0" />
            <span className="leading-none">Customize Columns</span>
          </button>
        </div>
      </div>

      {/* Portfolio Filter */}
      <div className="mb-1 overflow-x-auto">
        <PortfolioFilter
          portfolios={portfolios}
          selectedPortfolios={selectedPortfolios}
          onChange={onPortfolioFilterChange}
        />
      </div>

      <div className="overflow-auto max-h-[calc(100vh-180px)] rounded-xl border border-slate-200 shadow-lg">
        <table className="w-full min-w-max">
          <thead className="bg-gradient-to-r from-slate-100 to-slate-200 border-b-2 border-slate-300 sticky top-0 z-10">
          <tr>
            {visibleColumns.map(col => {
              const Icon = col.icon;
              return (
                <th
                  key={col.id}
                  className={`p-1 font-bold text-slate-700 uppercase text-xs tracking-wide ${
                    col.id === 'actions' ? 'text-right' : 'text-left'
                  } ${col.id === 'lastPrice' ? 'min-w-[180px]' : ''} ${col.id === 'companyName' ? 'max-w-[140px]' : ''}`}
                >
                  <div className="flex items-center gap-2 relative">
                    {Icon && <Icon size={16} />}
                    <span>{col.label}</span>
                    {!col.required && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setDropdownOpen(dropdownOpen === col.id ? null : col.id);
                        }}
                        className="ml-1 p-1 hover:bg-slate-300 rounded transition-colors"
                        title="Column options"
                      >
                        <ChevronDown size={14} />
                      </button>
                    )}
                    {dropdownOpen === col.id && (
                      <div
                        className="absolute top-full left-0 mt-1 bg-white border border-slate-300 rounded-lg shadow-lg z-10 min-w-[160px]"
                        onMouseLeave={() => setDropdownOpen(null)}
                      >
                        <button
                          onClick={() => toggleColumnVisibility(col.id)}
                          className="w-full flex items-center gap-2 px-3 py-2 hover:bg-slate-100 transition-colors text-left"
                        >
                          <EyeOff size={16} />
                          <span className="text-sm font-normal normal-case">Hide Column</span>
                        </button>
                      </div>
                    )}
                  </div>
                </th>
              );
            })}
          </tr>
          </thead>
          <tbody>
          {filteredSummaries.length === 0 ? (
            <tr>
              <td colSpan={visibleColSpan} className="p-12 text-center text-slate-400">
                <TrendingUp size={48} className="mx-auto mb-3 opacity-50" />
                <p className="text-lg">No tickers yet. Add your first lot to get started!</p>
              </td>
            </tr>
          ) : (
            filteredSummaries.map((summary, idx) => (
              <tr
                key={`${summary.ticker}-${summary.positionType}`}
                className={`border-b border-slate-200 transition-colors ${
                  summary.positionType === 'short'
                    ? 'bg-red-50 hover:bg-red-100'
                    : idx % 2 === 0 ? 'bg-white hover:bg-blue-50' : 'bg-slate-50 hover:bg-blue-50'
                }`}
              >
                {visibleColumns.map(col => (
                  <td key={col.id} className={`p-1 ${col.id === 'actions' ? 'text-right' : ''} ${col.id === 'lastPrice' ? 'min-w-[180px]' : ''} ${col.id === 'companyName' ? 'max-w-[140px]' : ''}`}>
                    {renderCellContent(col.id, summary)}
                  </td>
                ))}
              </tr>
            ))
          )}
          </tbody>
        </table>
      </div>

      {showCustomization && (
        <ColumnCustomization
          columns={columns}
          onApply={(newColumns) => {
            setColumns(newColumns);

            // Save only the minimal data (id and visible) to avoid serialization issues with icons
            const columnsToSave = newColumns.map(col => ({
              id: col.id,
              visible: col.visible,
            }));

            saveToLocalStorage(
              STORAGE_KEYS.TICKER_COLUMNS,
              STORAGE_VERSIONS.TICKER_COLUMNS,
              columnsToSave
            );
            setShowCustomization(false);
          }}
          onClose={() => setShowCustomization(false)}
        />
      )}
    </>
  );
}
