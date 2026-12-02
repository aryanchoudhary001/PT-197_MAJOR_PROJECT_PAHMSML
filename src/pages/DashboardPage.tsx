import { useEffect, useState, type MouseEvent } from 'react';
import type { SavedPredictionRecord } from '../components/PredictionHistory';
import type { EvaluationMetricsData } from './EvaluationPage';

interface DatasetSummaryOverview {
  datasetFile: string;
  rawRows: number;
  cleanedRows: number;
  removedRows: number;
  split: {
    trainRows: number;
    testRows: number;
  };
  targetDistribution: {
    class0Count: number;
    class1Count: number;
    class0Pct: number;
    class1Pct: number;
  };
  numericStats: Array<{ feature: string }>;
  categoricalStats: Array<{ feature: string }>;
}

interface DashboardPageProps {
  metrics: EvaluationMetricsData | null;
  metricsLoading: boolean;
  metricsError: string | null;
  historyItems: SavedPredictionRecord[];
  historyLoading: boolean;
  historyError: string | null;
  onNavigate: (path: string) => void;
}

const QUICK_SHORTCUTS = [
  {
    label: 'Make a Prediction',
    path: '/predict',
    description: 'Enter the 11 clinical and lifestyle inputs and get an ANN prediction.',
  },
  {
    label: 'Model Evaluation',
    path: '/evaluation',
    description: 'Inspect test metrics, confusion matrix, ROC curve, and PR curve.',
  },
  {
    label: 'Dataset Explorer',
    path: '/dataset',
    description: 'View dataset counts, feature meanings, cleaning steps, and sample rows.',
  },
  {
    label: 'Explainable AI',
    path: '/explainability',
    description: 'See which input features influence the ANN most on held-out test data.',
  },
  {
    label: 'Prediction History',
    path: '/history',
    description: 'Search, inspect, and manage explicitly saved prediction records.',
  },
  {
    label: 'About Project',
    path: '/about',
    description: 'Read project overview, objectives, workflow, tech stack, and limitations.',
  },
];

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function DashboardPage({
  metrics,
  metricsLoading,
  metricsError,
  historyItems,
  historyLoading,
  historyError,
  onNavigate,
}: DashboardPageProps) {
  const [datasetInfo, setDatasetInfo] = useState<DatasetSummaryOverview | null>(null);
  const [datasetLoading, setDatasetLoading] = useState(true);
  const [datasetError, setDatasetError] = useState<string | null>(null);

  // Load real dataset overview counts from /api/dataset (cached on the server).
  useEffect(() => {
    let cancelled = false;
    setDatasetLoading(true);
    setDatasetError(null);

    fetch('/api/dataset')
      .then(async (res) => {
        if (!res.ok) {
          throw new Error('Failed to load dataset summary.');
        }
        return (await res.json()) as DatasetSummaryOverview;
      })
      .then((data) => {
        if (!cancelled) {
          setDatasetInfo(data);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDatasetError('Unable to load dataset summary.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setDatasetLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  function handleLinkClick(e: MouseEvent<HTMLAnchorElement>, path: string) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    onNavigate(path);
  }

  const totalInputFeatures = datasetInfo
    ? datasetInfo.numericStats.length + datasetInfo.categoricalStats.length
    : null;

  const latestRecord = !historyError && historyItems.length > 0 ? historyItems[0] : null;
  const recentRecords = !historyError ? historyItems.slice(0, 4) : [];

  return (
    <div className="space-y-8">
      {/* Project Intro Banner */}
      <section
        aria-labelledby="project-overview-heading"
        className="rounded-xl border border-slate-200 bg-white p-6"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#DC2626]">
              IILM University · Major Project (PT-197)
            </p>
            <h2
              id="project-overview-heading"
              className="mt-1 text-xl font-semibold text-[#0F172A]"
            >
              Predictive Analytic Health Monitoring Using Machine Learning
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">
              CardioPredict trains a 3-layer Artificial Neural Network on the cleaned Kaggle
              Cardiovascular Disease dataset to classify 11 health and lifestyle parameters and
              evaluate performance on held-out test records.
            </p>
          </div>

          <a
            href="/predict"
            onClick={(e) => handleLinkClick(e, '/predict')}
            className="inline-flex shrink-0 items-center justify-center rounded-md bg-[#DC2626] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#B91C1C]"
          >
            Make a Prediction
          </a>
        </div>
      </section>

      {/* 1. Dashboard Overview Cards */}
      <section aria-labelledby="overview-cards-heading">
        <h2 id="overview-cards-heading" className="mb-3 text-base font-semibold text-[#0F172A]">
          Overview Summary
        </h2>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {/* Total dataset records */}
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium uppercase text-slate-500">Total Dataset Records</p>
            {datasetLoading && !datasetInfo ? (
              <p className="mt-2 text-sm text-slate-400">Loading...</p>
            ) : datasetInfo ? (
              <>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-[#0F172A]">
                  {datasetInfo.rawRows.toLocaleString()}
                </p>
                <p className="mt-1 text-xs text-slate-500 tabular-nums">
                  {datasetInfo.cleanedRows.toLocaleString()} after cleaning
                </p>
              </>
            ) : (
              <p className="mt-2 text-sm text-slate-500">No data available</p>
            )}
          </div>

          {/* Total input features */}
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium uppercase text-slate-500">Total Input Features</p>
            {datasetLoading && totalInputFeatures === null ? (
              <p className="mt-2 text-sm text-slate-400">Loading...</p>
            ) : totalInputFeatures !== null ? (
              <>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-[#0F172A]">
                  {totalInputFeatures}
                </p>
                <p className="mt-1 text-xs text-slate-500">Target: cardio (0 / 1)</p>
              </>
            ) : (
              <p className="mt-2 text-sm text-slate-500">No data available</p>
            )}
          </div>

          {/* Model accuracy */}
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium uppercase text-slate-500">Model Accuracy</p>
            {metricsLoading && !metrics ? (
              <p className="mt-2 text-sm text-slate-400">Loading...</p>
            ) : metrics ? (
              <>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-[#DC2626]">
                  {(metrics.accuracy * 100).toFixed(1)}%
                </p>
                <p className="mt-1 font-mono text-xs text-slate-500 tabular-nums">
                  Score: {metrics.accuracy.toFixed(3)}
                </p>
              </>
            ) : (
              <p className="mt-2 text-sm text-slate-500">No data available</p>
            )}
          </div>

          {/* Total saved predictions */}
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium uppercase text-slate-500">Saved Predictions</p>
            {historyLoading && historyItems.length === 0 && !historyError ? (
              <p className="mt-2 text-sm text-slate-400">Loading...</p>
            ) : !historyError ? (
              <>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-[#0F172A]">
                  {historyItems.length.toLocaleString()}
                </p>
                <p className="mt-1 text-xs text-slate-500">Explicitly saved records</p>
              </>
            ) : (
              <p className="mt-2 text-sm text-slate-500">No data available</p>
            )}
          </div>

          {/* Latest prediction date */}
          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium uppercase text-slate-500">Latest Prediction</p>
            {historyLoading && historyItems.length === 0 && !historyError ? (
              <p className="mt-2 text-sm text-slate-400">Loading...</p>
            ) : latestRecord ? (
              <>
                <p className="mt-1.5 text-sm font-semibold tabular-nums text-[#0F172A]">
                  {formatDateTime(latestRecord.predictionTimestamp)}
                </p>
                <p className="mt-1 truncate text-xs text-slate-500">
                  {latestRecord.personName ? latestRecord.personName : 'Unnamed Record'}
                </p>
              </>
            ) : (
              <p className="mt-2 text-sm text-slate-500">No data available</p>
            )}
          </div>
        </div>
      </section>

      {/* 2. Model Performance & 3. Dataset Summary */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Model Performance Section */}
        <section
          aria-labelledby="model-performance-heading"
          className="rounded-xl border border-slate-200 bg-white p-6"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 id="model-performance-heading" className="text-base font-semibold text-[#0F172A]">
              Model Performance (Held-Out Test Set)
            </h2>
            <a
              href="/evaluation"
              onClick={(e) => handleLinkClick(e, '/evaluation')}
              className="text-xs font-semibold text-[#DC2626] hover:underline"
            >
              Full Evaluation →
            </a>
          </div>

          {metricsLoading && !metrics && (
            <p className="mt-4 text-sm text-slate-500">Loading model evaluation metrics...</p>
          )}

          {metricsError && !metrics && (
            <p className="mt-4 text-sm text-red-900">No data available</p>
          )}

          {metrics && (
            <>
              <div className="mt-4 space-y-3">
                {(
                  [
                    ['Accuracy', metrics.accuracy],
                    ['Precision', metrics.precision],
                    ['Recall', metrics.recall],
                    ['F1-Score', metrics.f1],
                    ['ROC-AUC', metrics.roc_auc],
                  ] as const
                ).map(([label, value]) => (
                  <div key={label}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">{label}</span>
                      <span className="font-mono font-semibold tabular-nums text-[#0F172A]">
                        {value.toFixed(3)} ({(value * 100).toFixed(1)}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full ${
                          label === 'ROC-AUC' ? 'bg-[#DC2626]' : 'bg-[#0F172A]'
                        }`}
                        style={{ width: `${(value * 100).toFixed(1)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-600">
                <span className="font-semibold text-[#0F172A]">What accuracy means: </span>
                Accuracy shows the percentage of unseen test records that the ANN predicted
                correctly. Here, {(metrics.accuracy * 100).toFixed(1)}% of the{' '}
                {metrics.test_records.toLocaleString()} test records matched the actual dataset label.
              </div>
            </>
          )}
        </section>

        {/* Dataset Summary Section */}
        <section
          aria-labelledby="dataset-summary-heading"
          className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 id="dataset-summary-heading" className="text-base font-semibold text-[#0F172A]">
                Dataset Summary
              </h2>
              <a
                href="/dataset"
                onClick={(e) => handleLinkClick(e, '/dataset')}
                className="text-xs font-semibold text-[#DC2626] hover:underline"
              >
                Open Dataset Explorer →
              </a>
            </div>

            {datasetLoading && !datasetInfo && (
              <p className="mt-4 text-sm text-slate-500">Loading dataset summary...</p>
            )}

            {datasetError && !datasetInfo && (
              <p className="mt-4 text-sm text-red-900">No data available</p>
            )}

            {datasetInfo && (
              <>
                <dl className="mt-4 space-y-2.5 text-sm">
                  <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                    <dt className="text-slate-600">Dataset Name</dt>
                    <dd className="font-mono text-xs font-semibold text-[#0F172A]">
                      {datasetInfo.datasetFile.split('/').pop()}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                    <dt className="text-slate-600">Number of Records</dt>
                    <dd className="font-mono text-xs font-medium tabular-nums text-[#0F172A]">
                      {datasetInfo.rawRows.toLocaleString()} raw ·{' '}
                      {datasetInfo.cleanedRows.toLocaleString()} cleaned
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                    <dt className="text-slate-600">Input Features</dt>
                    <dd className="font-medium text-[#0F172A]">
                      {totalInputFeatures} parameters
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                    <dt className="text-slate-600">Target Column</dt>
                    <dd className="font-mono text-xs font-semibold text-[#DC2626]">
                      cardio (0 = Absent, 1 = Present)
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4 pb-1">
                    <dt className="text-slate-600">Training &amp; Testing Split</dt>
                    <dd className="font-mono text-xs font-medium tabular-nums text-[#0F172A]">
                      {datasetInfo.split.trainRows.toLocaleString()} train (80%) /{' '}
                      {datasetInfo.split.testRows.toLocaleString()} test (20%)
                    </dd>
                  </div>
                </dl>

                {/* Simple Class Balance Bar */}
                <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <div className="mb-1.5 flex justify-between text-xs text-slate-600 tabular-nums">
                    <span>
                      Class 0: {datasetInfo.targetDistribution.class0Pct.toFixed(1)}%
                    </span>
                    <span>
                      Class 1: {datasetInfo.targetDistribution.class1Pct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full bg-[#059669]"
                      style={{ width: `${datasetInfo.targetDistribution.class0Pct.toFixed(2)}%` }}
                    />
                    <div
                      className="h-full bg-[#DC2626]"
                      style={{ width: `${datasetInfo.targetDistribution.class1Pct.toFixed(2)}%` }}
                    />
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="mt-5">
            <button
              type="button"
              onClick={() => onNavigate('/dataset')}
              className="cursor-pointer rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Open Dataset Explorer
            </button>
          </div>
        </section>
      </div>

      {/* 4. Recent Prediction Activity */}
      <section
        aria-labelledby="recent-predictions-heading"
        className="rounded-xl border border-slate-200 bg-white p-6"
      >
        <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center">
          <div>
            <h2 id="recent-predictions-heading" className="text-base font-semibold text-[#0F172A]">
              Recent Prediction Activity
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Latest explicitly saved predictions from Prediction History
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('/history')}
            className="cursor-pointer self-start rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50 sm:self-auto"
          >
            View All Prediction History
          </button>
        </div>

        {historyLoading && historyItems.length === 0 && !historyError && (
          <p className="mt-4 text-sm text-slate-500">Loading recent predictions...</p>
        )}

        {historyError && (
          <p className="mt-4 text-sm text-slate-600">
            No data available ({historyError})
          </p>
        )}

        {!historyLoading && !historyError && recentRecords.length === 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
            <span>No saved predictions yet. Run a prediction and click Save Prediction to see it here.</span>
            <button
              type="button"
              onClick={() => onNavigate('/predict')}
              className="cursor-pointer rounded-md bg-[#DC2626] px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-[#B91C1C]"
            >
              Make a Prediction
            </button>
          </div>
        )}

        {recentRecords.length > 0 && (
          <div className="mt-4 divide-y divide-slate-100">
            {recentRecords.map((item) => {
              const isClass1 = item.predictedClass === 1;
              const predictedPct = (item.classProbabilities.predicted * 100).toFixed(1);
              return (
                <div
                  key={item.predictionId}
                  className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="text-sm font-semibold text-[#0F172A]">
                      {item.personName ? item.personName : 'Unnamed Record'}
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
                      {formatDateTime(item.predictionTimestamp)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <span
                      className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold ${
                        isClass1
                          ? 'border-red-200 bg-red-50 text-[#991B1B]'
                          : 'border-emerald-200 bg-emerald-50 text-[#065F46]'
                      }`}
                    >
                      Class {item.predictedClass} — {isClass1 ? 'Disease-Present' : 'No Disease'}
                    </span>
                    <span className="font-mono text-xs font-semibold tabular-nums text-slate-700">
                      {predictedPct}% probability
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 5. Quick Navigation */}
      <section aria-labelledby="quick-navigation-heading">
        <h2 id="quick-navigation-heading" className="mb-3 text-base font-semibold text-[#0F172A]">
          Quick Navigation
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {QUICK_SHORTCUTS.map((shortcut) => (
            <a
              key={shortcut.path}
              href={shortcut.path}
              onClick={(e) => handleLinkClick(e, shortcut.path)}
              className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition hover:border-red-200 hover:bg-red-50/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]"
            >
              <div>
                <h3 className="text-base font-semibold text-[#0F172A] group-hover:text-[#991B1B]">
                  {shortcut.label}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {shortcut.description}
                </p>
              </div>
              <span className="mt-4 inline-flex items-center text-xs font-semibold text-[#DC2626]">
                Open {shortcut.label} →
              </span>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
