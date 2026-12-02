import { useEffect, useMemo, useState } from 'react';
import type { SubmittedPatientFeatures } from './PredictionInsights';

export interface SavedPredictionRecord {
  predictionId: string;
  personName?: string;
  inputFeatures: SubmittedPatientFeatures;
  predictedClass: 0 | 1;
  classProbabilities: {
    class0: number;
    class1: number;
    predicted: number;
  };
  predictionTimestamp: string;
  modelInfo: {
    modelType: string;
    threshold: number;
    dataset: string;
    targetColumn: string;
    recordsAfterCleaning?: number;
  };
  savedAt: string;
}

interface PredictionHistoryProps {
  items: SavedPredictionRecord[];
  storageMode?: 'mongodb' | 'memory' | null;
  loading: boolean;
  error: string | null;
  errorCode: string | null;
  successMessage: string | null;
  deletingId: string | null;
  selectedItem: SavedPredictionRecord | null;
  loadingDetailId: string | null;
  onRefresh: () => void;
  onViewDetail: (predictionId: string) => void;
  onCloseDetail: () => void;
  onDelete: (predictionId: string) => void;
  onDismissSuccess: () => void;
  onExplain?: (predictionId: string) => void;
}

const LEVEL_LABELS: Record<1 | 2 | 3, string> = {
  1: 'Normal',
  2: 'Above normal',
  3: 'Well above normal',
};

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function PredictionHistory({
  items,
  storageMode = null,
  loading,
  error,
  errorCode,
  successMessage,
  deletingId,
  selectedItem,
  loadingDetailId,
  onRefresh,
  onViewDetail,
  onCloseDetail,
  onDelete,
  onDismissSuccess,
  onExplain,
}: PredictionHistoryProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const isUnconfigured = errorCode === 'MONGODB_NOT_CONFIGURED';
  const normalizedSearch = searchQuery.trim().toLowerCase();

  useEffect(() => {
    if (!selectedItem) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onCloseDetail();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedItem, onCloseDetail]);

  const filteredItems = useMemo(() => {
    if (!normalizedSearch) return items;
    return items.filter((item) =>
      (item.personName ?? '').toLowerCase().includes(normalizedSearch)
    );
  }, [items, normalizedSearch]);

  return (
    <section
      id="prediction-history"
      aria-labelledby="prediction-history-heading"
      className="mt-8 border-t border-slate-200 pt-6"
    >
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h3
            id="prediction-history-heading"
            className="text-[1.25rem] font-semibold text-[#0F172A]"
          >
            Prediction History
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            Explicitly saved predictions stored in MongoDB Atlas (academic prototype records)
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex cursor-pointer items-center justify-center rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
        >
          {loading ? 'Refreshing...' : 'Refresh history'}
        </button>
      </div>

      {/* Search by Person Name */}
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <label htmlFor="history-search-name" className="sr-only">
            Search saved predictions by person name
          </label>
          <input
            id="history-search-name"
            type="search"
            maxLength={80}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by person name..."
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#DC2626] focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-3 text-xs text-slate-500 tabular-nums">
          {normalizedSearch && (
            <>
              <span>
                Showing {filteredItems.length} of {items.length} saved records
              </span>
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="cursor-pointer font-medium text-[#DC2626] hover:underline"
              >
                Clear search
              </button>
            </>
          )}
        </div>
      </div>

      {storageMode === 'memory' && !error && (
        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-950">
          <span className="font-semibold">Temporary In-Memory Storage Active:</span>{' '}
          <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">MONGODB_URI</code> is not configured or MongoDB Atlas is offline. Saved predictions work normally during this session, but they will clear when the server restarts.
        </div>
      )}

      {successMessage && (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <span>{successMessage}</span>
          <button
            type="button"
            onClick={onDismissSuccess}
            className="cursor-pointer text-xs font-medium text-emerald-800 underline hover:text-emerald-950"
          >
            Dismiss
          </button>
        </div>
      )}

      {isUnconfigured && error && (
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">
          <p className="font-semibold">MongoDB Atlas Not Configured</p>
          <p className="mt-1 text-xs leading-relaxed text-amber-900">{error}</p>
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-xs text-amber-900">
            <li>Create a MongoDB Atlas cluster and database user with read/write access.</li>
            <li>Allow network access in Atlas Network Access for the application server.</li>
            <li>
              Set <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">MONGODB_URI</code> in your server environment / AI Studio Secrets and restart the server.
            </li>
          </ol>
        </div>
      )}

      {!isUnconfigured && error && (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          <p>{error}</p>
          {errorCode === 'MONGODB_AUTH_ERROR' && (
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-red-800">
              <li>Confirm the user exists under MongoDB Atlas → Database Access with Read/Write permissions.</li>
              <li>Use the Database User password (not your Atlas console login) and remove any &lt; &gt; brackets.</li>
              <li>URL-encode special password characters (for example @ → %40, : → %3A, # → %23) or use an alphanumeric password, then update MONGODB_URI and restart.</li>
            </ul>
          )}
        </div>
      )}

      {loading && items.length === 0 && !error && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
          Loading saved predictions from MongoDB...
        </div>
      )}

      {!loading && !error && items.length === 0 && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          No saved predictions yet. Predictions are not stored automatically—run a prediction above and click{' '}
          <span className="font-medium text-[#0F172A]">Save Prediction</span> to store a record here.
        </div>
      )}

      {!loading && !error && items.length > 0 && filteredItems.length === 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          <span>
            No saved predictions matching &ldquo;{searchQuery.trim()}&rdquo;.
          </span>
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="cursor-pointer rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Clear search
          </button>
        </div>
      )}

      {filteredItems.length > 0 && (
        <div className="mt-4 space-y-3">
          {filteredItems.map((item) => {
            const isClass1 = item.predictedClass === 1;
            const predictedPct = (item.classProbabilities.predicted * 100).toFixed(1);
            const class1Pct = (item.classProbabilities.class1 * 100).toFixed(1);
            const f = item.inputFeatures;
            const isDeleting = deletingId === item.predictionId;
            const isLoadingDetail = loadingDetailId === item.predictionId;

            return (
              <article
                key={item.predictionId}
                className="rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300"
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div className="min-w-0 flex-1">
                    <div className="mb-2 flex flex-wrap items-baseline gap-2">
                      <span className="text-sm font-semibold text-[#0F172A]">
                        {item.personName ? item.personName : 'Unnamed Record'}
                      </span>
                      {!item.personName && (
                        <span className="text-xs text-slate-400">No person name provided</span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <span
                        className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold ${
                          isClass1
                            ? 'border-red-200 bg-red-50 text-[#991B1B]'
                            : 'border-emerald-200 bg-emerald-50 text-[#065F46]'
                        }`}
                      >
                        Class {item.predictedClass} — {isClass1 ? 'Disease-Present' : 'No Disease'}
                      </span>
                      <span
                        className={`font-mono text-sm font-bold tabular-nums ${
                          isClass1 ? 'text-[#DC2626]' : 'text-[#059669]'
                        }`}
                      >
                        {predictedPct}% predicted prob
                      </span>
                      <span className="font-mono text-xs text-slate-500 tabular-nums">
                        (Class 1: {class1Pct}%)
                      </span>
                    </div>

                    <p className="mt-2 font-mono text-xs text-slate-500 tabular-nums">
                      Saved: {formatDateTime(item.savedAt)} · Predicted: {formatDateTime(item.predictionTimestamp)}
                    </p>

                    <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-slate-700 sm:grid-cols-4 lg:grid-cols-6">
                      <div>
                        <span className="text-slate-500">Age:</span>{' '}
                        <span className="font-medium tabular-nums">{f.age} yrs</span>
                      </div>
                      <div>
                        <span className="text-slate-500">Gender:</span>{' '}
                        <span className="font-medium">{f.gender === 1 ? 'Female' : 'Male'}</span>
                      </div>
                      <div>
                        <span className="text-slate-500">Size:</span>{' '}
                        <span className="font-medium tabular-nums">
                          {f.height} cm / {f.weight} kg
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500">BP:</span>{' '}
                        <span className="font-medium tabular-nums">
                          {f.ap_hi}/{f.ap_lo} mmHg
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500">Chol / Gluc:</span>{' '}
                        <span className="font-medium">
                          {LEVEL_LABELS[f.cholesterol] ?? String(f.cholesterol)} / {LEVEL_LABELS[f.gluc] ?? String(f.gluc)}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500">Lifestyle:</span>{' '}
                        <span className="font-medium">
                          {f.smoke === 1 ? 'Smokes' : 'Non-smoker'} ·{' '}
                          {f.alco === 1 ? 'Alcohol' : 'No alcohol'} ·{' '}
                          {f.active === 1 ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {onExplain && (
                      <button
                        type="button"
                        onClick={() => onExplain(item.predictionId)}
                        disabled={isDeleting}
                        className="cursor-pointer rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-[#0F172A] transition hover:bg-slate-50 disabled:opacity-60"
                      >
                        Explain
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onViewDetail(item.predictionId)}
                      disabled={isLoadingDetail || isDeleting}
                      className="cursor-pointer rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
                    >
                      {isLoadingDetail ? 'Loading...' : 'Details'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(item.predictionId)}
                      disabled={isDeleting}
                      className="cursor-pointer rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-[#991B1B] transition hover:bg-red-100 disabled:opacity-60"
                    >
                      {isDeleting ? 'Deleting...' : 'Delete'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {selectedItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="saved-prediction-detail-title"
          onClick={onCloseDetail}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h4
                  id="saved-prediction-detail-title"
                  className="text-lg font-semibold text-[#0F172A]"
                >
                  Saved Prediction Record
                </h4>
                <p className="mt-1 font-mono text-xs text-slate-500">
                  ID: {selectedItem.predictionId}
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseDetail}
                className="cursor-pointer rounded-md border border-slate-300 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
            </div>

            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
              <span className="text-slate-600">Person Name: </span>
              <span className="font-semibold text-[#0F172A]">
                {selectedItem.personName ? selectedItem.personName : 'Not provided'}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-semibold text-slate-600">Classification &amp; Probabilities</p>
                <dl className="mt-2 space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-slate-600">Predicted Class</dt>
                    <dd className="font-mono font-semibold text-[#0F172A]">
                      Class {selectedItem.predictedClass} (
                      {selectedItem.predictedClass === 1 ? 'Disease-Present' : 'No Disease'})
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-600">Class 0 Probability</dt>
                    <dd className="font-mono tabular-nums text-[#0F172A]">
                      {(selectedItem.classProbabilities.class0 * 100).toFixed(2)}%
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-slate-600">Class 1 Probability</dt>
                    <dd className="font-mono tabular-nums text-[#DC2626]">
                      {(selectedItem.classProbabilities.class1 * 100).toFixed(2)}%
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-semibold text-slate-600">Model &amp; Dataset Metadata</p>
                <dl className="mt-2 space-y-1.5 text-xs">
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-600">Model</dt>
                    <dd className="text-right font-medium text-[#0F172A]">
                      {selectedItem.modelInfo.modelType}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-600">Dataset</dt>
                    <dd className="font-mono text-[#0F172A]">{selectedItem.modelInfo.dataset}</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-slate-600">Threshold</dt>
                    <dd className="font-mono tabular-nums text-[#0F172A]">
                      {selectedItem.modelInfo.threshold.toFixed(2)}
                    </dd>
                  </div>
                  {selectedItem.modelInfo.recordsAfterCleaning !== undefined && (
                    <div className="flex justify-between gap-2">
                      <dt className="text-slate-600">Cleaned Dataset Rows</dt>
                      <dd className="font-mono tabular-nums text-[#0F172A]">
                        {selectedItem.modelInfo.recordsAfterCleaning.toLocaleString()}
                      </dd>
                    </div>
                  )}
                </dl>
              </div>
            </div>

            <div className="mt-4 rounded-lg border border-slate-200 p-4">
              <p className="text-xs font-semibold text-slate-600">Saved Input Features</p>
              <dl className="mt-2 grid grid-cols-2 gap-x-6 gap-y-2 text-xs sm:grid-cols-3">
                <div>
                  <dt className="text-slate-500">Age</dt>
                  <dd className="font-medium text-[#0F172A]">{selectedItem.inputFeatures.age} years</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Gender</dt>
                  <dd className="font-medium text-[#0F172A]">
                    {selectedItem.inputFeatures.gender === 1 ? 'Female (1)' : 'Male (2)'}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Height / Weight</dt>
                  <dd className="font-medium text-[#0F172A]">
                    {selectedItem.inputFeatures.height} cm / {selectedItem.inputFeatures.weight} kg
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Systolic / Diastolic BP</dt>
                  <dd className="font-medium text-[#0F172A]">
                    {selectedItem.inputFeatures.ap_hi} / {selectedItem.inputFeatures.ap_lo} mmHg
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Cholesterol</dt>
                  <dd className="font-medium text-[#0F172A]">
                    {LEVEL_LABELS[selectedItem.inputFeatures.cholesterol] ?? 'Unknown'} ({selectedItem.inputFeatures.cholesterol})
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Glucose</dt>
                  <dd className="font-medium text-[#0F172A]">
                    {LEVEL_LABELS[selectedItem.inputFeatures.gluc] ?? 'Unknown'} ({selectedItem.inputFeatures.gluc})
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Smoking</dt>
                  <dd className="font-medium text-[#0F172A]">
                    {selectedItem.inputFeatures.smoke === 1 ? 'Yes' : 'No'}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Alcohol Intake</dt>
                  <dd className="font-medium text-[#0F172A]">
                    {selectedItem.inputFeatures.alco === 1 ? 'Yes' : 'No'}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Physically Active</dt>
                  <dd className="font-medium text-[#0F172A]">
                    {selectedItem.inputFeatures.active === 1 ? 'Yes' : 'No'}
                  </dd>
                </div>
              </dl>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
