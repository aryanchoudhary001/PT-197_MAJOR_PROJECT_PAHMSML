export interface FeatureImportanceItemData {
  feature: string;
  label: string;
  type: 'Numerical' | 'Categorical';
  rocAucDrop: number;
  rocAucStd: number;
  accuracyDrop: number;
  relativeSharePct: number;
}

interface FeatureImportanceChartProps {
  features: FeatureImportanceItemData[];
  baselineRocAuc: number;
  baselineAccuracy: number;
  testRecords: number;
  repeats: number;
}

const SIMPLE_HINTS: Record<string, string> = {
  ap_hi: 'Upper blood pressure',
  ap_lo: 'Lower blood pressure',
  age: 'Patient age in years',
  cholesterol: 'Blood cholesterol category',
  weight: 'Body weight in kg',
  height: 'Body height in cm',
  gluc: 'Blood glucose category',
  active: 'Regular physical activity',
  smoke: 'Smoking habit',
  alco: 'Alcohol intake',
  gender: 'Female (1) / Male (2)',
};

export function FeatureImportanceChart({
  features,
  baselineRocAuc,
  baselineAccuracy,
  testRecords,
  repeats,
}: FeatureImportanceChartProps) {
  const maxDrop = Math.max(0.0001, ...features.map((f) => Math.max(0, f.rocAucDrop)));

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6">
      <div className="flex flex-col justify-between gap-2 border-b border-slate-200 pb-4 sm:flex-row sm:items-end">
        <div>
          <h3 className="text-base font-semibold text-[#0F172A]">
            Permutation Feature Importance (All 11 Input Features)
          </h3>
          <p className="mt-1 text-xs text-slate-600 tabular-nums">
            Measured on {testRecords.toLocaleString()} held-out test records ({repeats} shuffles per feature)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-slate-600 tabular-nums">
          <span>Baseline ROC-AUC: {baselineRocAuc.toFixed(3)}</span>
          <span aria-hidden="true">·</span>
          <span>Baseline Acc: {baselineAccuracy.toFixed(3)}</span>
        </div>
      </div>

      {/* Horizontal Bar Chart */}
      <div className="mt-5 space-y-4">
        {features.map((item, idx) => {
          const positiveDrop = Math.max(0, item.rocAucDrop);
          const barWidthPct = (positiveDrop / maxDrop) * 100;
          const isTopThree = idx < 3;
          const hint = SIMPLE_HINTS[item.feature] ?? item.label;

          return (
            <div key={item.feature} className="space-y-1.5">
              <div className="flex flex-col justify-between gap-1 sm:flex-row sm:items-baseline">
                <div className="flex flex-wrap items-baseline gap-2">
                  <span className="font-mono text-xs font-semibold text-[#0F172A]">
                    {item.feature}
                  </span>
                  <span className="text-xs font-medium text-slate-700">{item.label}</span>
                  <span className="text-xs text-slate-400">— {hint}</span>
                </div>

                <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
                  <span
                    className={
                      isTopThree ? 'font-semibold text-[#DC2626]' : 'font-medium text-slate-700'
                    }
                  >
                    {item.relativeSharePct.toFixed(1)}% share
                  </span>
                  <span className="text-slate-500">
                    ROC-AUC drop: {item.rocAucDrop >= 0 ? '+' : ''}
                    {item.rocAucDrop.toFixed(4)}
                  </span>
                </div>
              </div>

              <div
                className="h-3.5 w-full overflow-hidden rounded-full bg-slate-100"
                role="img"
                aria-label={`${item.feature} importance share ${item.relativeSharePct.toFixed(1)} percent`}
              >
                <div
                  className={`h-full rounded-full ${
                    isTopThree ? 'bg-[#DC2626]' : 'bg-slate-700'
                  }`}
                  style={{ width: `${Math.max(positiveDrop > 0 ? 1.5 : 0, barWidthPct).toFixed(2)}%` }}
                />
              </div>

              <div className="flex flex-wrap gap-x-4 gap-y-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                <span>Type: {item.type}</span>
                <span>
                  Accuracy drop: {item.accuracyDrop >= 0 ? '+' : ''}
                  {(item.accuracyDrop * 100).toFixed(2)}%
                </span>
                <span>Std across {repeats} runs: ±{item.rocAucStd.toFixed(4)}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
