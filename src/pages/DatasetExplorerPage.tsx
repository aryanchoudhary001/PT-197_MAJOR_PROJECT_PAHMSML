import { useEffect, useState, type FormEvent } from 'react';
import {
  DatasetCharts,
  type DatasetCategoryStat,
  type DatasetDistributionBucket,
  type DatasetTargetDistribution,
} from '../components/DatasetCharts';

interface DatasetSummaryData {
  datasetFile: string;
  delimiter: string;
  rawRows: number;
  cleanedRows: number;
  removedRows: number;
  cleaningReasons: {
    malformedOrNonNumeric: number;
    invalidCategoryOrTarget: number;
    invalidAge: number;
    invalidHeightOrWeight: number;
    invalidBloodPressure: number;
  };
  split: {
    trainRows: number;
    testRows: number;
    testRatio: number;
    stratified: boolean;
    seed: number;
  };
  targetDistribution: DatasetTargetDistribution;
  numericStats: Array<{
    feature: string;
    label: string;
    unit: string;
    min: number;
    max: number;
    mean: number;
    median: number;
    std: number;
  }>;
  categoricalStats: DatasetCategoryStat[];
  distributions: {
    ageGroups: DatasetDistributionBucket[];
    bloodPressureCategories: DatasetDistributionBucket[];
    cholesterol: DatasetDistributionBucket[];
    glucose: DatasetDistributionBucket[];
  };
}

interface DatasetPreviewRow {
  rowNumber: number;
  age: number;
  gender: number;
  height: number;
  weight: number;
  ap_hi: number;
  ap_lo: number;
  cholesterol: number;
  gluc: number;
  smoke: number;
  alco: number;
  active: number;
  cardio: 0 | 1;
}

interface DatasetPreviewData {
  page: number;
  pageSize: number;
  totalRecords: number;
  totalPages: number;
  rows: DatasetPreviewRow[];
}

interface FeatureInfoRow {
  column: string;
  role: 'Input Feature' | 'Target Column';
  values: string;
  meaning: string;
}

const FEATURE_GUIDE: FeatureInfoRow[] = [
  {
    column: 'age',
    role: 'Input Feature',
    values: '18 – 100 years',
    meaning: 'Patient age (stored as days in the CSV and converted to years).',
  },
  {
    column: 'gender',
    role: 'Input Feature',
    values: '1 = Female, 2 = Male',
    meaning: 'Biological sex using the original Kaggle dataset encoding.',
  },
  {
    column: 'height',
    role: 'Input Feature',
    values: '100 – 230 cm',
    meaning: 'Body height measured in centimeters.',
  },
  {
    column: 'weight',
    role: 'Input Feature',
    values: '30 – 250 kg',
    meaning: 'Body weight measured in kilograms.',
  },
  {
    column: 'ap_hi',
    role: 'Input Feature',
    values: '70 – 250 mmHg',
    meaning: 'Upper (systolic) blood pressure reading.',
  },
  {
    column: 'ap_lo',
    role: 'Input Feature',
    values: '40 – 150 mmHg',
    meaning: 'Lower (diastolic) blood pressure reading.',
  },
  {
    column: 'cholesterol',
    role: 'Input Feature',
    values: '1 = Normal, 2 = Above normal, 3 = Well above normal',
    meaning: 'Blood cholesterol level category.',
  },
  {
    column: 'gluc',
    role: 'Input Feature',
    values: '1 = Normal, 2 = Above normal, 3 = Well above normal',
    meaning: 'Blood glucose (sugar) level category.',
  },
  {
    column: 'smoke',
    role: 'Input Feature',
    values: '0 = No, 1 = Yes',
    meaning: 'Whether the person smokes.',
  },
  {
    column: 'alco',
    role: 'Input Feature',
    values: '0 = No, 1 = Yes',
    meaning: 'Whether the person consumes alcohol.',
  },
  {
    column: 'active',
    role: 'Input Feature',
    values: '0 = No, 1 = Yes',
    meaning: 'Whether the person does regular physical activity.',
  },
  {
    column: 'cardio',
    role: 'Target Column',
    values: '0 = Absent, 1 = Present',
    meaning: 'Target label used to identify whether cardiovascular disease is present.',
  },
];

interface DatasetExplorerPageProps {
  onNavigate: (path: string) => void;
}

export function DatasetExplorerPage({ onNavigate }: DatasetExplorerPageProps) {
  const [summary, setSummary] = useState<DatasetSummaryData | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  const [preview, setPreview] = useState<DatasetPreviewData | null>(null);
  const [previewLoading, setPreviewLoading] = useState(true);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const [page, setPage] = useState(1);
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');

  // Load dataset statistics, cleaning breakdown, and chart distributions from /api/dataset.
  useEffect(() => {
    let cancelled = false;
    setSummaryLoading(true);
    setSummaryError(null);

    fetch('/api/dataset')
      .then(async (res) => {
        if (!res.ok) {
          throw new Error('Failed to load dataset summary.');
        }
        return (await res.json()) as DatasetSummaryData;
      })
      .then((data) => {
        if (!cancelled) {
          setSummary(data);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSummaryError('Unable to load dataset summary from backend.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setSummaryLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // Load 10 preview rows at a time from /api/dataset/preview.
  useEffect(() => {
    let cancelled = false;
    setPreviewLoading(true);
    setPreviewError(null);

    const params = new URLSearchParams({
      page: String(page),
      pageSize: '10',
    });
    if (appliedSearch) {
      params.set('search', appliedSearch);
    }

    fetch(`/api/dataset/preview?${params.toString()}`)
      .then(async (res) => {
        if (!res.ok) {
          throw new Error('Failed to load dataset preview.');
        }
        return (await res.json()) as DatasetPreviewData;
      })
      .then((data) => {
        if (!cancelled) {
          setPreview(data);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPreviewError('Unable to load dataset preview rows.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setPreviewLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [page, appliedSearch]);

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    setPage(1);
    setAppliedSearch(searchInput.trim());
  }

  function handleClearSearch() {
    setSearchInput('');
    setAppliedSearch('');
    setPage(1);
  }

  const datasetFileName = summary?.datasetFile.split('/').pop() ?? 'cardio_train_21a705d2.csv';
  const totalInputFeatures = summary
    ? summary.numericStats.length + summary.categoricalStats.length
    : 11;
  const genderStat = summary?.categoricalStats.find((stat) => stat.feature === 'gender');

  return (
    <div className="space-y-8">
      {summaryLoading && !summary && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
          Loading Kaggle dataset information from backend...
        </div>
      )}

      {summaryError && !summary && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-900">
          {summaryError}
        </div>
      )}

      {summary && (
        <>
          {/* 1. Dataset Information Cards */}
          <section aria-labelledby="dataset-info-heading">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 id="dataset-info-heading" className="text-lg font-semibold text-[#0F172A]">
                Dataset Information
              </h2>
              <span className="font-mono text-xs text-slate-500">
                Source: {summary.datasetFile} (delimiter &ldquo;{summary.delimiter}&rdquo;)
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-medium uppercase text-slate-500">Dataset Name</p>
                <p className="mt-1 truncate font-mono text-sm font-semibold text-[#0F172A]">
                  {datasetFileName}
                </p>
                <p className="mt-1 text-xs text-slate-500">Kaggle Cardiovascular Disease</p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-medium uppercase text-slate-500">Total Records</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-[#0F172A]">
                  {summary.rawRows.toLocaleString()}
                </p>
                <p className="mt-1 text-xs text-slate-500 tabular-nums">
                  {summary.cleanedRows.toLocaleString()} kept after cleaning
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-medium uppercase text-slate-500">Total Features</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-[#0F172A]">
                  {totalInputFeatures}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  + 1 target column (id excluded)
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-medium uppercase text-slate-500">Target Column</p>
                <p className="mt-1 font-mono text-lg font-semibold text-[#DC2626]">cardio</p>
                <p className="mt-1 text-xs text-slate-500">0 = No Disease, 1 = Present</p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-medium uppercase text-slate-500">Training Records</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-[#0F172A]">
                  {summary.split.trainRows.toLocaleString()}
                </p>
                <p className="mt-1 text-xs text-slate-500">80% stratified split</p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-medium uppercase text-slate-500">Testing Records</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-[#0F172A]">
                  {summary.split.testRows.toLocaleString()}
                </p>
                <p className="mt-1 text-xs text-slate-500">20% held-out split</p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 sm:col-span-2">
                <p className="text-xs font-medium uppercase text-slate-500">
                  Records Removed During Cleaning
                </p>
                <p className="mt-1 text-2xl font-semibold tabular-nums text-[#991B1B]">
                  {summary.removedRows.toLocaleString()}
                </p>
                <p className="mt-1 text-xs text-slate-500 tabular-nums">
                  {((summary.removedRows / summary.rawRows) * 100).toFixed(2)}% of raw CSV rows filtered out as invalid or impossible values
                </p>
              </div>
            </div>
          </section>

          {/* 2. Simple Charts */}
          <section aria-labelledby="dataset-charts-heading">
            <div className="mb-3">
              <h2 id="dataset-charts-heading" className="text-lg font-semibold text-[#0F172A]">
                Dataset Distribution Charts
              </h2>
              <p className="text-xs text-slate-600">
                Generated directly from the {summary.cleanedRows.toLocaleString()} cleaned records in{' '}
                <code className="rounded bg-slate-100 px-1 py-0.5 font-mono">{datasetFileName}</code>
              </p>
            </div>

            <DatasetCharts
              cleanedRows={summary.cleanedRows}
              targetDistribution={summary.targetDistribution}
              genderStat={genderStat}
              ageGroups={summary.distributions.ageGroups}
              cholesterolBuckets={summary.distributions.cholesterol}
            />
          </section>

          {/* 3. Data Cleaning Information */}
          <section
            aria-labelledby="data-cleaning-heading"
            className="rounded-xl border border-slate-200 bg-white p-6"
          >
            <h2 id="data-cleaning-heading" className="text-lg font-semibold text-[#0F172A]">
              How Data Cleaning Works
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Before training the ANN, <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-xs">loadAndCleanCardioDataset()</code> checks every row in the CSV and removes{' '}
              <span className="font-semibold text-[#0F172A] tabular-nums">
                {summary.removedRows.toLocaleString()}
              </span>{' '}
              unreliable records.
            </p>

            <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#0F172A]">
                    1. Removing Invalid Blood Pressure Values
                  </h3>
                  <span className="font-mono text-xs font-semibold text-[#991B1B] tabular-nums">
                    -{summary.cleaningReasons.invalidBloodPressure.toLocaleString()} rows
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  Rows are removed if upper pressure (<code className="font-mono">ap_hi</code>) is outside 70–250 mmHg, lower pressure (<code className="font-mono">ap_lo</code>) is outside 40–150 mmHg, or <code className="font-mono">ap_hi &lt;= ap_lo</code>. Upper blood pressure must always be higher than lower blood pressure.
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#0F172A]">
                    2. Removing Invalid Height and Weight Values
                  </h3>
                  <span className="font-mono text-xs font-semibold text-[#991B1B] tabular-nums">
                    -{summary.cleaningReasons.invalidHeightOrWeight.toLocaleString()} rows
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  Rows are removed if height is outside 100–230 cm or weight is outside 30–250 kg. Extreme typos would skew <code className="font-mono">StandardScaler</code> mean/standard deviation values and hurt ANN training.
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#0F172A]">
                    3. Converting Age from Days into Years
                  </h3>
                  <span className="font-mono text-xs font-semibold text-[#991B1B] tabular-nums">
                    -{summary.cleaningReasons.invalidAge.toLocaleString()} rows
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  In the raw Kaggle CSV, age is recorded in days (for example, 18,393 days). We divide by 365.25 and round to whole years (<code className="font-mono">18–100</code>) so the model and the prediction form use the same unit.
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#0F172A]">
                    4. Why the id Column Is Not Used
                  </h3>
                  <span className="font-mono text-xs text-slate-500 tabular-nums">
                    malformed/cat: -{(summary.cleaningReasons.malformedOrNonNumeric + summary.cleaningReasons.invalidCategoryOrTarget).toLocaleString()}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  The <code className="font-mono">id</code> column is only a serial record number from the CSV file. It has no medical relationship to heart health, so excluding it prevents the ANN from learning meaningless ID patterns.
                </p>
              </div>
            </div>
          </section>

          {/* 4. Feature Information Table */}
          <section
            aria-labelledby="feature-info-heading"
            className="rounded-xl border border-slate-200 bg-white"
          >
            <div className="border-b border-slate-200 px-6 py-4">
              <h2 id="feature-info-heading" className="text-lg font-semibold text-[#0F172A]">
                Feature Information (12 Dataset Columns)
              </h2>
              <p className="mt-1 text-xs text-slate-600">
                Original Kaggle column names used by the ANN pipeline (11 input features + 1 target column).
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                    <th className="px-6 py-3">Column Name</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Values / Range</th>
                    <th className="px-6 py-3">Simple Explanation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {FEATURE_GUIDE.map((item) => (
                    <tr key={item.column} className="hover:bg-slate-50/70">
                      <td className="px-6 py-3 font-mono text-xs font-semibold text-[#0F172A]">
                        {item.column}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span
                          className={
                            item.role === 'Target Column'
                              ? 'font-semibold text-[#DC2626]'
                              : 'text-slate-600'
                          }
                        >
                          {item.role}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-700">
                        {item.values}
                      </td>
                      <td className="px-6 py-3 text-xs leading-relaxed text-slate-600">
                        {item.meaning}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {/* 5. Dataset Preview (10 rows at a time) */}
      <section
        aria-labelledby="dataset-preview-heading"
        className="rounded-xl border border-slate-200 bg-white"
      >
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-end">
          <div>
            <h2 id="dataset-preview-heading" className="text-lg font-semibold text-[#0F172A]">
              Dataset Preview (10 Records per Page)
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Showing cleaned records from the actual CSV with age converted to years.
            </p>
          </div>

          <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-center gap-2">
            <label htmlFor="dataset-preview-search" className="sr-only">
              Search dataset preview records
            </label>
            <input
              id="dataset-preview-search"
              type="text"
              maxLength={50}
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search age, BP (140/90), male/female..."
              className="w-56 rounded-md border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-[#0F172A] placeholder:text-slate-400 focus:border-[#DC2626] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              className="cursor-pointer rounded-md bg-[#0F172A] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-slate-800"
            >
              Search
            </button>
            {(appliedSearch || searchInput) && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="cursor-pointer rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Clear
              </button>
            )}
          </form>
        </div>

        {previewLoading && (
          <div className="p-6 text-sm text-slate-500">Loading dataset records...</div>
        )}

        {previewError && !previewLoading && (
          <div className="p-6 text-sm text-red-900">{previewError}</div>
        )}

        {!previewLoading && !previewError && preview && (
          <>
            {preview.rows.length === 0 ? (
              <div className="p-6 text-sm text-slate-600">
                No cleaned dataset records matched &ldquo;{appliedSearch}&rdquo;.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 font-mono text-slate-600">
                      <th className="px-4 py-2.5">#</th>
                      <th className="px-3 py-2.5">age</th>
                      <th className="px-3 py-2.5">gender</th>
                      <th className="px-3 py-2.5">height</th>
                      <th className="px-3 py-2.5">weight</th>
                      <th className="px-3 py-2.5">ap_hi</th>
                      <th className="px-3 py-2.5">ap_lo</th>
                      <th className="px-3 py-2.5">cholesterol</th>
                      <th className="px-3 py-2.5">gluc</th>
                      <th className="px-3 py-2.5">smoke</th>
                      <th className="px-3 py-2.5">alco</th>
                      <th className="px-3 py-2.5">active</th>
                      <th className="px-4 py-2.5">cardio</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                    {preview.rows.map((row) => (
                      <tr key={row.rowNumber} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5 text-slate-500">{row.rowNumber}</td>
                        <td className="px-3 py-2.5 text-[#0F172A]">{row.age}</td>
                        <td className="px-3 py-2.5 text-slate-700">{row.gender}</td>
                        <td className="px-3 py-2.5 text-slate-700">{row.height}</td>
                        <td className="px-3 py-2.5 text-slate-700">{row.weight}</td>
                        <td className="px-3 py-2.5 text-[#0F172A]">{row.ap_hi}</td>
                        <td className="px-3 py-2.5 text-[#0F172A]">{row.ap_lo}</td>
                        <td className="px-3 py-2.5 text-slate-700">{row.cholesterol}</td>
                        <td className="px-3 py-2.5 text-slate-700">{row.gluc}</td>
                        <td className="px-3 py-2.5 text-slate-700">{row.smoke}</td>
                        <td className="px-3 py-2.5 text-slate-700">{row.alco}</td>
                        <td className="px-3 py-2.5 text-slate-700">{row.active}</td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`font-semibold ${
                              row.cardio === 1 ? 'text-[#DC2626]' : 'text-[#059669]'
                            }`}
                          >
                            {row.cardio}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 px-6 py-3 text-xs text-slate-600 sm:flex-row">
              <span className="font-mono tabular-nums">
                Page {preview.page.toLocaleString()} of {preview.totalPages.toLocaleString()} ·{' '}
                {preview.totalRecords.toLocaleString()} matching records
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={preview.page <= 1}
                  className="cursor-pointer rounded-md border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(preview.totalPages, p + 1))}
                  disabled={preview.page >= preview.totalPages}
                  className="cursor-pointer rounded-md border border-slate-300 bg-white px-3 py-1.5 font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => onNavigate('/predict')}
          className="cursor-pointer rounded-md bg-[#DC2626] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#B91C1C]"
        >
          Try Prediction Form
        </button>
        <button
          type="button"
          onClick={() => onNavigate('/evaluation')}
          className="cursor-pointer rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
        >
          View Model Evaluation
        </button>
      </div>
    </div>
  );
}
