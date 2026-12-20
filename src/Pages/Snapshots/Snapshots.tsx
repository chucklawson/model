import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { generateClient } from 'aws-amplify/data';
import type { Schema } from '../../../amplify/data/resource';
import { Camera, Plus, Trash2, Edit2, Play, X, RefreshCw } from 'lucide-react';
import type { PortfolioSnapshot } from '../../types';
import { useSnapshot } from '../../contexts/SnapshotContext';
import logger from '../../utils/logger';

const client = generateClient<Schema>();

const SIZE_WARN_THRESHOLD = 300_000;

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

function lotCount(lotsJson: string): number {
  try {
    return (JSON.parse(lotsJson) as unknown[]).length;
  } catch {
    return 0;
  }
}

export default function SnapshotsPage() {
  const navigate = useNavigate();
  const { activeSnapshot, setActiveSnapshot } = useSnapshot();

  const [snapshots, setSnapshots] = useState<PortfolioSnapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [showTakeModal, setShowTakeModal] = useState(false);
  const [editingSnapshot, setEditingSnapshot] = useState<PortfolioSnapshot | null>(null);
  const [takeName, setTakeName] = useState('');
  const [takeDescription, setTakeDescription] = useState('');
  const [taking, setTaking] = useState(false);
  const [takeError, setTakeError] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);

  useEffect(() => {
    const sub = client.models.PortfolioSnapshot.observeQuery().subscribe({
      next: ({ items }) => {
        const mapped: PortfolioSnapshot[] = items
          .filter(item => item !== null)
          .map(item => ({
            id: item.id,
            name: item.name,
            description: item.description ?? undefined,
            capturedAt: item.capturedAt,
            lotsJson: item.lotsJson,
            cashPositionsJson: item.cashPositionsJson,
            portfoliosJson: item.portfoliosJson,
            createdAt: item.createdAt ?? undefined,
            updatedAt: item.updatedAt ?? undefined,
            owner: item.owner ?? undefined,
          }))
          .sort((a, b) => b.capturedAt.localeCompare(a.capturedAt));
        setSnapshots(mapped);
        setLoading(false);
      },
      error: (err: Error) => {
        logger.error({ error: err }, 'PortfolioSnapshot subscription error');
        setPageError('Failed to load snapshots');
        setLoading(false);
      },
    });
    return () => sub.unsubscribe();
  }, []);

  const handleTakeSnapshot = useCallback(async () => {
    if (!takeName.trim()) return;
    setTaking(true);
    setTakeError(null);
    try {
      // Paginate through all lots
      let lotsData: unknown[] = [];
      let lotsToken: string | null | undefined = undefined;
      do {
        const res = await client.models.TickerLot.list({ limit: 1000, nextToken: lotsToken ?? undefined });
        lotsData = [...lotsData, ...res.data];
        lotsToken = res.nextToken as string | null | undefined;
      } while (lotsToken);

      // Paginate through all cash positions
      let cashData: unknown[] = [];
      let cashToken: string | null | undefined = undefined;
      do {
        const res = await client.models.CashPosition.list({ limit: 1000, nextToken: cashToken ?? undefined });
        cashData = [...cashData, ...res.data];
        cashToken = res.nextToken as string | null | undefined;
      } while (cashToken);

      // Paginate through all portfolios
      let portData: unknown[] = [];
      let portToken: string | null | undefined = undefined;
      do {
        const res = await client.models.Portfolio.list({ limit: 1000, nextToken: portToken ?? undefined });
        portData = [...portData, ...res.data];
        portToken = res.nextToken as string | null | undefined;
      } while (portToken);

      const lotsJson = JSON.stringify(lotsData);
      const cashPositionsJson = JSON.stringify(cashData);
      const portfoliosJson = JSON.stringify(portData);

      if (lotsJson.length > SIZE_WARN_THRESHOLD) {
        setTakeError(`Warning: snapshot is large (${Math.round(lotsJson.length / 1024)}KB). Proceeding anyway.`);
      }

      await client.models.PortfolioSnapshot.create({
        name: takeName.trim(),
        description: takeDescription.trim() || undefined,
        capturedAt: new Date().toISOString(),
        lotsJson,
        cashPositionsJson,
        portfoliosJson,
      });

      setShowTakeModal(false);
      setTakeName('');
      setTakeDescription('');
    } catch (err) {
      logger.error({ error: err }, 'Failed to take snapshot');
      setTakeError('Failed to save snapshot. Please try again.');
    } finally {
      setTaking(false);
    }
  }, [takeName, takeDescription]);

  const handleLoad = useCallback((snapshot: PortfolioSnapshot) => {
    setActiveSnapshot(snapshot);
    navigate('/tickers');
  }, [setActiveSnapshot, navigate]);

  const handleDelete = useCallback(async (snapshot: PortfolioSnapshot) => {
    if (!confirm(`Delete snapshot "${snapshot.name}"? This cannot be undone.`)) return;
    try {
      await client.models.PortfolioSnapshot.delete({ id: snapshot.id });
      if (activeSnapshot?.id === snapshot.id) {
        setActiveSnapshot(null);
      }
    } catch (err) {
      logger.error({ error: err, snapshotId: snapshot.id }, 'Failed to delete snapshot');
      setPageError('Failed to delete snapshot');
    }
  }, [activeSnapshot, setActiveSnapshot]);

  const openEdit = useCallback((snapshot: PortfolioSnapshot) => {
    setEditingSnapshot(snapshot);
    setEditName(snapshot.name);
    setEditDescription(snapshot.description ?? '');
  }, []);

  const handleSaveEdit = useCallback(async () => {
    if (!editingSnapshot || !editName.trim()) return;
    setSaving(true);
    try {
      await client.models.PortfolioSnapshot.update({
        id: editingSnapshot.id,
        name: editName.trim(),
        description: editDescription.trim() || undefined,
      });
      if (activeSnapshot?.id === editingSnapshot.id) {
        setActiveSnapshot({ ...activeSnapshot, name: editName.trim(), description: editDescription.trim() || undefined });
      }
      setEditingSnapshot(null);
    } catch (err) {
      logger.error({ error: err, snapshotId: editingSnapshot.id }, 'Failed to update snapshot');
    } finally {
      setSaving(false);
    }
  }, [editingSnapshot, editName, editDescription, activeSnapshot, setActiveSnapshot]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-900 to-slate-900 p-6">
      <div className="max-w-5xl mx-auto">
        {/* Page Header */}
        <div className="bg-white rounded-2xl shadow-2xl overflow-hidden mb-6">
          <div className="bg-gradient-to-r from-indigo-600 via-violet-600 to-purple-600 p-6 text-white">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Camera size={28} />
                <div>
                  <h1 className="text-2xl font-bold">Portfolio Snapshots</h1>
                  <p className="text-indigo-200 text-sm mt-0.5">
                    Freeze your holdings at a point in time and load them for analysis
                  </p>
                </div>
              </div>
              <button
                onClick={() => { setShowTakeModal(true); setTakeError(null); setTakeName(''); setTakeDescription(''); }}
                className="bg-white text-indigo-700 px-4 py-2 rounded-lg font-semibold hover:bg-indigo-50 transition-all flex items-center gap-2 shadow-lg"
              >
                <Plus size={18} />
                Take Snapshot
              </button>
            </div>
          </div>
        </div>

        {/* Error */}
        {pageError && (
          <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-lg mb-4 flex justify-between items-center">
            <p className="text-red-700 font-semibold">{pageError}</p>
            <button onClick={() => setPageError(null)} className="text-red-500 hover:text-red-700"><X size={16}/></button>
          </div>
        )}

        {/* Snapshot List */}
        <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
          {loading ? (
            <div className="text-center py-16">
              <RefreshCw size={36} className="mx-auto mb-3 text-indigo-500 animate-spin" />
              <p className="text-slate-500">Loading snapshots...</p>
            </div>
          ) : snapshots.length === 0 ? (
            <div className="text-center py-16">
              <Camera size={48} className="mx-auto mb-4 text-slate-300" />
              <p className="text-xl font-semibold text-slate-500">No snapshots yet</p>
              <p className="text-slate-400 mt-1">Click "Take Snapshot" to save your current holdings</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {snapshots.map(snap => (
                <div key={snap.id} className={`p-4 flex items-center justify-between hover:bg-slate-50 transition-all ${activeSnapshot?.id === snap.id ? 'bg-amber-50 border-l-4 border-amber-500' : ''}`}>
                  <div className="flex-1 min-w-0 mr-4">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-800 truncate">{snap.name}</span>
                      {activeSnapshot?.id === snap.id && (
                        <span className="bg-amber-100 text-amber-700 text-xs font-bold px-2 py-0.5 rounded-full whitespace-nowrap">Active</span>
                      )}
                    </div>
                    {snap.description && <p className="text-sm text-slate-500 truncate mt-0.5">{snap.description}</p>}
                    <div className="flex items-center gap-3 mt-1">
                      <span className="text-xs text-slate-400">{formatDate(snap.capturedAt)}</span>
                      <span className="text-xs text-indigo-600 font-medium">{lotCount(snap.lotsJson)} lots</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      onClick={() => handleLoad(snap)}
                      title="Load snapshot"
                      className="bg-indigo-600 text-white px-3 py-1.5 rounded-lg text-sm font-semibold hover:bg-indigo-700 transition-all flex items-center gap-1.5"
                    >
                      <Play size={14} />
                      Load
                    </button>
                    <button
                      onClick={() => openEdit(snap)}
                      title="Edit snapshot"
                      className="bg-slate-100 text-slate-600 p-1.5 rounded-lg hover:bg-slate-200 transition-all"
                    >
                      <Edit2 size={16} />
                    </button>
                    <button
                      onClick={() => handleDelete(snap)}
                      title="Delete snapshot"
                      className="bg-red-50 text-red-500 p-1.5 rounded-lg hover:bg-red-100 transition-all"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Take Snapshot Modal */}
      {showTakeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-60 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full">
            <div className="bg-gradient-to-r from-indigo-600 to-violet-600 p-4 text-white rounded-t-xl flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Camera size={20} />
                <span className="font-bold text-lg">Take Snapshot</span>
              </div>
              <button onClick={() => setShowTakeModal(false)} className="hover:bg-white/20 p-1 rounded transition-all"><X size={18}/></button>
            </div>
            <div className="p-6">
              <p className="text-slate-600 text-sm mb-4">
                This will save your current lots, cash positions, and portfolios as a named snapshot.
              </p>
              <div className="mb-4">
                <label className="block text-sm font-semibold text-slate-700 mb-1">Name <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  value={takeName}
                  onChange={e => setTakeName(e.target.value)}
                  placeholder="e.g. Q4 2026 Holdings"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  autoFocus
                />
              </div>
              <div className="mb-4">
                <label className="block text-sm font-semibold text-slate-700 mb-1">Description (optional)</label>
                <input
                  type="text"
                  value={takeDescription}
                  onChange={e => setTakeDescription(e.target.value)}
                  placeholder="e.g. Before rebalancing"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              {takeError && <p className="text-red-600 text-sm mb-3">{takeError}</p>}
              <div className="flex gap-3 justify-end">
                <button
                  onClick={() => setShowTakeModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-600 text-sm font-semibold hover:bg-slate-50 transition-all"
                >
                  Cancel
                </button>
                <button
                  onClick={handleTakeSnapshot}
                  disabled={taking || !takeName.trim()}
                  className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center gap-2"
                >
                  {taking ? <RefreshCw size={14} className="animate-spin" /> : <Camera size={14} />}
                  {taking ? 'Saving...' : 'Save Snapshot'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Snapshot Modal */}
      {editingSnapshot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-60 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full">
            <div className="bg-gradient-to-r from-slate-600 to-slate-700 p-4 text-white rounded-t-xl flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Edit2 size={20} />
                <span className="font-bold text-lg">Edit Snapshot</span>
              </div>
              <button onClick={() => setEditingSnapshot(null)} className="hover:bg-white/20 p-1 rounded transition-all"><X size={18}/></button>
            </div>
            <div className="p-6">
              <div className="mb-4">
                <label className="block text-sm font-semibold text-slate-700 mb-1">Name <span className="text-red-500">*</span></label>
                <input
                  type="text"
                  value={editName}
                  onChange={e => setEditName(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  autoFocus
                />
              </div>
              <div className="mb-4">
                <label className="block text-sm font-semibold text-slate-700 mb-1">Description (optional)</label>
                <input
                  type="text"
                  value={editDescription}
                  onChange={e => setEditDescription(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="flex gap-3 justify-end">
                <button
                  onClick={() => setEditingSnapshot(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-600 text-sm font-semibold hover:bg-slate-50 transition-all"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveEdit}
                  disabled={saving || !editName.trim()}
                  className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                  {saving ? 'Saving...' : 'Save'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
