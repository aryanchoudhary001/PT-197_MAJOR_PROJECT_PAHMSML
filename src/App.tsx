import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  PredictionInsights,
  type PredictionOutput,
  type SubmittedPatientFeatures,
} from './components/PredictionInsights';
import {
  PredictionHistory,
  type SavedPredictionRecord,
} from './components/PredictionHistory';

import {
  EvaluationCharts,
  type PrPoint,
  type RocPoint,
} from './components/EvaluationCharts';

interface MetricsResponse {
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

export function App() {
  const [age, setAge] = useState(45);
  const [gender, setGender] = useState<1 | 2>(1);
  const [height, setHeight] = useState(170);
  const [weight, setWeight] = useState(70);

  const [apHi, setApHi] = useState(120);
  const [apLo, setApLo] = useState(80);
  const [cholesterol, setCholesterol] = useState<1 | 2 | 3>(1);
  const [gluc, setGluc] = useState<1 | 2 | 3>(1);

  const [smoke, setSmoke] = useState<0 | 1>(0);
  const [alco, setAlco] = useState<0 | 1>(0);
  const [active, setActive] = useState<0 | 1>(1);

  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PredictionOutput | null>(null);
  const [submittedInput, setSubmittedInput] = useState<SubmittedPatientFeatures | null>(null);
  const [predictionTimestamp, setPredictionTimestamp] = useState<string>('');
  const [predictionIsoTimestamp, setPredictionIsoTimestamp] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [metrics, setMetrics] = useState<MetricsResponse | null>(null);

  const [savingPrediction, setSavingPrediction] = useState(false);
  const [savedPredictionId, setSavedPredictionId] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [historyItems, setHistoryItems] = useState<SavedPredictionRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyErrorCode, setHistoryErrorCode] = useState<string | null>(null);
  const [historySuccess, setHistorySuccess] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [selectedHistoryItem, setSelectedHistoryItem] = useState<SavedPredictionRecord | null>(null);
  const [loadingDetailId, setLoadingDetailId] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    setHistoryError(null);
    setHistoryErrorCode(null);
    try {
      const response = await fetch('/api/history');
      const data = (await response.json()) as {
        items?: SavedPredictionRecord[];
        error?: string;
        code?: string;
      };
      if (!response.ok) {
        setHistoryError(data.error || 'Failed to load prediction history.');
        setHistoryErrorCode(data.code ?? null);
      } else {
        setHistoryItems(Array.isArray(data.items) ? data.items : []);
      }
    } catch {
      setHistoryError('Unable to reach prediction history service.');
      setHistoryErrorCode(null);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    fetch('/api/metrics')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: MetricsResponse | null) => {
        if (data) setMetrics(data);
      })
      .catch(() => {});

    void loadHistory();
  }, [loadHistory]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaveError(null);
    setSavedPredictionId(null);

    if (apHi <= apLo) {
      setResult(null);
      setSubmittedInput(null);
      setError('Systolic blood pressure must be greater than diastolic blood pressure.');
      return;
    }

    const payload: SubmittedPatientFeatures = {
      age,
      gender,
      height,
      weight,
      ap_hi: apHi,
      ap_lo: apLo,
      cholesterol,
      gluc,
      smoke,
      alco,
      active,
    };

    setLoading(true);
    try {
      const response = await fetch('/api/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (!response.ok) {
        setResult(null);
        setSubmittedInput(null);
        setError(data.error || 'Prediction failed.');
      } else {
        const now = new Date();
        setResult(data as PredictionOutput);
        setSubmittedInput(payload);
        setPredictionIsoTimestamp(now.toISOString());
        setPredictionTimestamp(
          now.toLocaleString(undefined, {
            year: 'numeric',
            month: 'short',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })
        );
      }
    } catch {
      setResult(null);
      setSubmittedInput(null);
      setError('Unable to reach prediction service.');
    } finally {
      setLoading(false);
    }
  }

  async function handleSavePrediction() {
    if (!result || !submittedInput || savingPrediction || savedPredictionId) return;
    setSavingPrediction(true);
    setSaveError(null);
    setHistorySuccess(null);

    try {
      const response = await fetch('/api/history', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input: submittedInput,
          predicted: result.predicted,
          probability: result.probability,
          predictionTimestamp: predictionIsoTimestamp,
        }),
      });
      const data = (await response.json()) as {
        item?: SavedPredictionRecord;
        error?: string;
        code?: string;
      };
      if (!response.ok || !data.item) {
        setSaveError(data.error || 'Failed to save prediction.');
      } else {
        setSavedPredictionId(data.item.predictionId);
        setHistoryItems((prev) => [data.item!, ...prev]);
        setHistoryError(null);
        setHistoryErrorCode(null);
        setHistorySuccess('Prediction saved to MongoDB Atlas.');
      }
    } catch {
      setSaveError('Unable to reach prediction history service.');
    } finally {
      setSavingPrediction(false);
    }
  }

  async function handleViewHistoryDetail(predictionId: string) {
    setLoadingDetailId(predictionId);
    setHistoryError(null);
    try {
      const response = await fetch(`/api/history/${encodeURIComponent(predictionId)}`);
      const data = (await response.json()) as {
        item?: SavedPredictionRecord;
        error?: string;
        code?: string;
      };
      if (!response.ok || !data.item) {
        setHistoryError(data.error || 'Failed to load saved prediction details.');
        setHistoryErrorCode(data.code ?? null);
      } else {
        setSelectedHistoryItem(data.item);
      }
    } catch {
      setHistoryError('Unable to fetch saved prediction details.');
    } finally {
      setLoadingDetailId(null);
    }
  }

  async function handleDeleteHistory(predictionId: string) {
    setDeletingId(predictionId);
    setHistoryError(null);
    setHistorySuccess(null);
    try {
      const response = await fetch(`/api/history/${encodeURIComponent(predictionId)}`, {
        method: 'DELETE',
      });
      const data = (await response.json()) as { error?: string; code?: string };
      if (!response.ok) {
        setHistoryError(data.error || 'Failed to delete saved prediction.');
        setHistoryErrorCode(data.code ?? null);
      } else {
        setHistoryItems((prev) => prev.filter((item) => item.predictionId !== predictionId));
        if (selectedHistoryItem?.predictionId === predictionId) {
          setSelectedHistoryItem(null);
        }
        if (savedPredictionId === predictionId) {
          setSavedPredictionId(null);
        }
        setHistorySuccess('Saved prediction deleted.');
      }
    } catch {
      setHistoryError('Unable to delete saved prediction.');
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <main className="mx-auto max-w-[1140px] px-6 py-10 text-[#0F172A]">
      <header className="mb-6">
        <h1 className="text-[2.25rem] font-bold tracking-tight leading-tight">
          ❤️ CardioPredict
        </h1>
        <h2 className="mt-2 text-[1.5rem] font-semibold leading-snug text-slate-800">
          Predictive Analytic Health Monitoring Using Machine Learning
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          IILM University | B.Tech Major Project Phase-I | ANN Prototype
        </p>
        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          This application is an academic machine learning demonstration based on a Kaggle dataset. Its output is a dataset-based model estimate and is not a validated personal clinical risk assessment, diagnosis, or medical advice.
        </div>
      </header>

      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-6"
      >
        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="space-y-4">
            <div>
              <label htmlFor="age" className="mb-1.5 block text-sm font-medium text-slate-800">
                Age (years)
              </label>
              <input
                id="age"
                type="number"
                min={18}
                max={100}
                value={age}
                onChange={(e) => setAge(Number(e.target.value))}
                className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm tabular-nums focus:border-[#DC2626] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="gender" className="mb-1.5 block text-sm font-medium text-slate-800">
                Gender (dataset encoding)
              </label>
              <select
                id="gender"
                value={gender}
                onChange={(e) => setGender(Number(e.target.value) as 1 | 2)}
                className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm focus:border-[#DC2626] focus:bg-white focus:outline-none"
              >
                <option value={1}>1 — Female</option>
                <option value={2}>2 — Male</option>
              </select>
            </div>

            <div>
              <label htmlFor="height" className="mb-1.5 block text-sm font-medium text-slate-800">
                Height (cm)
              </label>
              <input
                id="height"
                type="number"
                min={100}
                max={230}
                value={height}
                onChange={(e) => setHeight(Number(e.target.value))}
                className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm tabular-nums focus:border-[#DC2626] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="weight" className="mb-1.5 block text-sm font-medium text-slate-800">
                Weight (kg)
              </label>
              <input
                id="weight"
                type="number"
                min={30}
                max={250}
                value={weight}
                onChange={(e) => setWeight(Number(e.target.value))}
                className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm tabular-nums focus:border-[#DC2626] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label htmlFor="ap_hi" className="mb-1.5 block text-sm font-medium text-slate-800">
                Systolic BP (mmHg)
              </label>
              <input
                id="ap_hi"
                type="number"
                min={70}
                max={250}
                value={apHi}
                onChange={(e) => setApHi(Number(e.target.value))}
                className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm tabular-nums focus:border-[#DC2626] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="ap_lo" className="mb-1.5 block text-sm font-medium text-slate-800">
                Diastolic BP (mmHg)
              </label>
              <input
                id="ap_lo"
                type="number"
                min={40}
                max={150}
                value={apLo}
                onChange={(e) => setApLo(Number(e.target.value))}
                className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm tabular-nums focus:border-[#DC2626] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="cholesterol" className="mb-1.5 block text-sm font-medium text-slate-800">
                Cholesterol category
              </label>
              <select
                id="cholesterol"
                value={cholesterol}
                onChange={(e) => setCholesterol(Number(e.target.value) as 1 | 2 | 3)}
                className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm focus:border-[#DC2626] focus:bg-white focus:outline-none"
              >
                <option value={1}>Normal</option>
                <option value={2}>Above normal</option>
                <option value={3}>Well above normal</option>
              </select>
            </div>

            <div>
              <label htmlFor="gluc" className="mb-1.5 block text-sm font-medium text-slate-800">
                Glucose category
              </label>
              <select
                id="gluc"
                value={gluc}
                onChange={(e) => setGluc(Number(e.target.value) as 1 | 2 | 3)}
                className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm focus:border-[#DC2626] focus:bg-white focus:outline-none"
              >
                <option value={1}>Normal</option>
                <option value={2}>Above normal</option>
                <option value={3}>Well above normal</option>
              </select>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label htmlFor="smoke" className="mb-1.5 block text-sm font-medium text-slate-800">
                Smoking
              </label>
              <select
                id="smoke"
                value={smoke}
                onChange={(e) => setSmoke(Number(e.target.value) as 0 | 1)}
                className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm focus:border-[#DC2626] focus:bg-white focus:outline-none"
              >
                <option value={0}>No</option>
                <option value={1}>Yes</option>
              </select>
            </div>

            <div>
              <label htmlFor="alco" className="mb-1.5 block text-sm font-medium text-slate-800">
                Alcohol intake
              </label>
              <select
                id="alco"
                value={alco}
                onChange={(e) => setAlco(Number(e.target.value) as 0 | 1)}
                className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm focus:border-[#DC2626] focus:bg-white focus:outline-none"
              >
                <option value={0}>No</option>
                <option value={1}>Yes</option>
              </select>
            </div>

            <div>
              <label htmlFor="active" className="mb-1.5 block text-sm font-medium text-slate-800">
                Physically active
              </label>
              <select
                id="active"
                value={active}
                onChange={(e) => setActive(Number(e.target.value) as 0 | 1)}
                className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm focus:border-[#DC2626] focus:bg-white focus:outline-none"
              >
                <option value={1}>Yes</option>
                <option value={0}>No</option>
              </select>
            </div>
          </div>
        </div>

        <div className="mt-6">
          <button
            type="submit"
            disabled={loading}
            className="cursor-pointer rounded-md bg-[#DC2626] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#B91C1C] disabled:opacity-60"
          >
            {loading ? 'Predicting...' : 'Predict cardiovascular disease class'}
          </button>
        </div>
      </form>

      {error && (
        <div className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          {error}
        </div>
      )}

      {result && submittedInput && (
        <PredictionInsights
          result={result}
          input={submittedInput}
          timestamp={predictionTimestamp}
          onSavePrediction={handleSavePrediction}
          savingPrediction={savingPrediction}
          savedPredictionId={savedPredictionId}
          saveError={saveError}
        />
      )}

      <PredictionHistory
        items={historyItems}
        loading={historyLoading}
        error={historyError}
        errorCode={historyErrorCode}
        successMessage={historySuccess}
        deletingId={deletingId}
        selectedItem={selectedHistoryItem}
        loadingDetailId={loadingDetailId}
        onRefresh={loadHistory}
        onViewDetail={handleViewHistoryDetail}
        onCloseDetail={() => setSelectedHistoryItem(null)}
        onDelete={handleDeleteHistory}
        onDismissSuccess={() => setHistorySuccess(null)}
      />

      {metrics && (
        <section className="mt-8 border-t border-slate-200 pt-6">
          <h3 className="mb-4 text-[1.25rem] font-semibold text-[#0F172A]">
            Model evaluation on held-out test data
          </h3>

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
      )}
    </main>
  );
}

export default App;
