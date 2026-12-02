import type { MouseEvent } from 'react';
import { APP_ROUTES, type AppRoute } from '../routes';

export interface DashboardMetricsSummary {
  records_after_cleaning: number;
  test_records: number;
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
  roc_auc: number;
}

interface DashboardPageProps {
  metrics: DashboardMetricsSummary | null;
  metricsLoading: boolean;
  metricsError: string | null;
  historyCount: number | null;
  onNavigate: (path: string) => void;
}

export function DashboardPage({
  metrics,
  metricsLoading,
  metricsError,
  historyCount,
  onNavigate,
}: DashboardPageProps) {
  const moduleRoutes: AppRoute[] = APP_ROUTES.filter((r) => r.id !== 'dashboard');

  function handleCardClick(e: MouseEvent<HTMLAnchorElement>, path: string) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    onNavigate(path);
  }

  return (
    <div className="space-y-8">
      {/* Project Overview Card */}
      <section
        aria-labelledby="project-overview-heading"
        className="rounded-xl border border-slate-200 bg-white p-6"
      >
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#DC2626]">
              IILM University · B.Tech Major Project Phase-I
            </p>
            <h2
              id="project-overview-heading"
              className="mt-1 text-xl font-semibold text-[#0F172A]"
            >
              Predictive Analytic Health Monitoring Using Machine Learning
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">
              CardioPredict trains an Artificial Neural Network (MLPClassifier 32, 16 with
              StandardScaler) on the cleaned Kaggle Cardiovascular Disease dataset to classify
              11 clinical and lifestyle parameters and evaluate held-out test performance.
            </p>
          </div>

          <a
            href="/predict"
            onClick={(e) => handleCardClick(e, '/predict')}
            className="inline-flex shrink-0 items-center justify-center rounded-md bg-[#DC2626] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#B91C1C]"
          >
            Run New Prediction
          </a>
        </div>
      </section>

      {/* Real Backend Model Metrics Summary */}
      <section aria-labelledby="dashboard-metrics-heading">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 id="dashboard-metrics-heading" className="text-base font-semibold text-[#0F172A]">
            Live Backend Model Snapshot
          </h2>
          {metrics && (
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              {metrics.records_after_cleaning.toLocaleString()} cleaned ·{' '}
              {metrics.test_records.toLocaleString()} test rows
            </span>
          )}
        </div>

        {metricsLoading && !metrics && (
          <div className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-500">
            Loading model evaluation metrics from backend...
          </div>
        )}

        {metricsError && !metrics && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
            {metricsError}
          </div>
        )}

        {metrics && (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium uppercase text-slate-500">Accuracy</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-[#0F172A]">
                {metrics.accuracy.toFixed(3)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium uppercase text-slate-500">Precision</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-[#0F172A]">
                {metrics.precision.toFixed(3)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium uppercase text-slate-500">Recall</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-[#0F172A]">
                {metrics.recall.toFixed(3)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium uppercase text-slate-500">F1 Score</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-[#0F172A]">
                {metrics.f1.toFixed(3)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium uppercase text-slate-500">ROC-AUC</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-[#DC2626]">
                {metrics.roc_auc.toFixed(3)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium uppercase text-slate-500">Saved Records</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-[#0F172A]">
                {historyCount !== null ? historyCount.toLocaleString() : '—'}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Navigation Cards */}
      <section aria-labelledby="module-navigation-heading">
        <h2 id="module-navigation-heading" className="mb-3 text-base font-semibold text-[#0F172A]">
          Application Modules
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {moduleRoutes.map((route) => (
            <a
              key={route.id}
              href={route.path}
              onClick={(e) => handleCardClick(e, route.path)}
              className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition hover:border-red-200 hover:bg-red-50/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]"
            >
              <div>
                <p className="font-mono text-xs font-medium text-slate-500">{route.path}</p>
                <h3 className="mt-1 text-base font-semibold text-[#0F172A] group-hover:text-[#991B1B]">
                  {route.label}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {route.description}
                </p>
              </div>
              <span className="mt-4 inline-flex items-center text-xs font-semibold text-[#DC2626]">
                Open {route.label} →
              </span>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
