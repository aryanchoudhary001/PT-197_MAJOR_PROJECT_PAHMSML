import {
  EvaluationCharts,
  type PrPoint,
  type RocPoint,
} from '../components/EvaluationCharts';

export interface EvaluationMetricsData {
  records_after_cleaning: number;
  test_records: number;
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
  roc_auc: number;
  confusion_matrix: [[number, number], [number, number]];
  roc_curve: RocPoint[];
  pr_curve: PrPoint[];
}

interface EvaluationPageProps {
  metrics: EvaluationMetricsData | null;
  loading: boolean;
  error: string | null;
  onRetry?: () => void;
}

export function EvaluationPage({ metrics, loading, error, onRetry }: EvaluationPageProps) {
  if (loading && !metrics) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
        Loading model evaluation metrics from backend...
      </div>
    );
  }

  if (error && !metrics) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-900">
        <span>{error}</span>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="cursor-pointer rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-900 hover:bg-red-100"
          >
            Retry
          </button>
        )}
      </div>
    );
  }

  if (!metrics) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        Model evaluation metrics are currently unavailable.
      </div>
    );
  }

  return (
    <section>
      <h2 className="mb-4 text-[1.25rem] font-semibold text-[#0F172A]">
        Model evaluation on held-out test data
      </h2>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        {(
          [
            ['accuracy', metrics.accuracy],
            ['precision', metrics.precision],
            ['recall', metrics.recall],
            ['f1', metrics.f1],
            ['roc_auc', metrics.roc_auc],
          ] as const
        ).map(([key, value]) => (
          <div key={key} className="rounded-md border border-slate-200 bg-white p-3">
            <p className="text-xs font-medium uppercase text-slate-500">
              {key.replace('_', '-')}
            </p>
            <p className="mt-1 text-2xl font-semibold tabular-nums text-[#0F172A]">
              {value.toFixed(3)}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-6">
        <p className="mb-2 text-sm font-medium text-slate-800">
          Confusion matrix (rows = actual class, columns = predicted class)
        </p>
        <div className="inline-block overflow-hidden rounded-md border border-slate-200 bg-white">
          <table className="border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 text-left">
                <th className="border-b border-r border-slate-200 px-4 py-2 font-medium" />
                <th className="border-b border-r border-slate-200 px-4 py-2 font-medium">
                  Predicted 0
                </th>
                <th className="border-b border-slate-200 px-4 py-2 font-medium">
                  Predicted 1
                </th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th className="border-b border-r border-slate-200 bg-slate-50 px-4 py-2 text-left font-medium">
                  Actual 0
                </th>
                <td className="border-b border-r border-slate-200 px-4 py-2 tabular-nums">
                  {metrics.confusion_matrix[0][0]}
                </td>
                <td className="border-b border-slate-200 px-4 py-2 tabular-nums">
                  {metrics.confusion_matrix[0][1]}
                </td>
              </tr>
              <tr>
                <th className="border-r border-slate-200 bg-slate-50 px-4 py-2 text-left font-medium">
                  Actual 1
                </th>
                <td className="border-r border-slate-200 px-4 py-2 tabular-nums">
                  {metrics.confusion_matrix[1][0]}
                </td>
                <td className="px-4 py-2 tabular-nums">
                  {metrics.confusion_matrix[1][1]}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <p className="mt-3 text-sm text-slate-600 tabular-nums">
        Training dataset after cleaning: {metrics.records_after_cleaning.toLocaleString()} rows; test set:{' '}
        {metrics.test_records.toLocaleString()} rows.
      </p>

      <EvaluationCharts
        rocCurve={metrics.roc_curve}
        prCurve={metrics.pr_curve}
        rocAuc={metrics.roc_auc}
        precision={metrics.precision}
        recall={metrics.recall}
        testRecords={metrics.test_records}
        positiveCount={metrics.confusion_matrix[1][0] + metrics.confusion_matrix[1][1]}
      />
    </section>
  );
}
