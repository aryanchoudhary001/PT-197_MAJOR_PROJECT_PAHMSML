interface AboutProjectPageProps {
  recordsAfterCleaning?: number;
  testRecords?: number;
  onNavigate: (path: string) => void;
}

export function AboutProjectPage({
  recordsAfterCleaning,
  testRecords,
  onNavigate,
}: AboutProjectPageProps) {
  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-semibold text-[#0F172A]">
          Predictive Analytic Health Monitoring Using Machine Learning
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          IILM University · Department of Computer Science and Engineering · B.Tech Major Project (PT-197)
        </p>

        <dl className="mt-6 grid grid-cols-1 gap-4 border-t border-slate-200 pt-5 text-sm sm:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <dt className="text-xs font-medium uppercase text-slate-500">Model Architecture</dt>
            <dd className="mt-1 font-medium text-[#0F172A]">
              ANN (MLPClassifier 32, 16 + StandardScaler)
            </dd>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <dt className="text-xs font-medium uppercase text-slate-500">Target Classification</dt>
            <dd className="mt-1 font-mono text-xs font-medium text-[#0F172A]">
              cardio (0 = Absent, 1 = Present, threshold = 0.50)
            </dd>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <dt className="text-xs font-medium uppercase text-slate-500">Dataset Source</dt>
            <dd className="mt-1 font-medium text-[#0F172A]">
              Kaggle Cardiovascular Disease Dataset (11 clinical &amp; lifestyle features)
            </dd>
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <dt className="text-xs font-medium uppercase text-slate-500">Dataset Counts (Cleaned / Test)</dt>
            <dd className="mt-1 font-mono text-xs font-medium tabular-nums text-[#0F172A]">
              {recordsAfterCleaning !== undefined && testRecords !== undefined
                ? `${recordsAfterCleaning.toLocaleString()} cleaned / ${testRecords.toLocaleString()} test rows`
                : 'Loaded from backend dataset on startup'}
            </dd>
          </div>
        </dl>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/predict')}
            className="cursor-pointer rounded-md bg-[#DC2626] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#B91C1C]"
          >
            Go to Prediction
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="cursor-pointer rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Back to Dashboard
          </button>
        </div>
      </section>
    </div>
  );
}
