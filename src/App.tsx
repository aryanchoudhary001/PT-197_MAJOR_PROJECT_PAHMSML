import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AppShell } from './components/AppShell';
import type { SavedPredictionRecord } from './components/PredictionHistory';
import type {
  PredictionOutput,
  SubmittedPatientFeatures,
} from './components/PredictionInsights';
import { AboutProjectPage } from './pages/AboutProjectPage';
import { DashboardPage } from './pages/DashboardPage';
import {
  DatasetExplorerPage,
  type DatasetSummaryData,
} from './pages/DatasetExplorerPage';
import { EvaluationPage, type EvaluationMetricsData } from './pages/EvaluationPage';
import { ExplainableAIPage } from './pages/ExplainableAIPage';
import { HistoryPage } from './pages/HistoryPage';
import { PredictPage } from './pages/PredictPage';
import { getRouteByPath, normalizePath } from './routes';
import { ApiRequestError, fetchJson } from './utils/api';

function parseWholeNumber(raw: string, label: string, min: number, max: number): { ok: true; value: number } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: `${label} is required.` };
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num)) {
    return { ok: false, error: `${label} must be a valid number.` };
  }
  if (!Number.isInteger(num)) {
    return { ok: false, error: `${label} must be a whole number (decimals are not allowed).` };
  }
  if (num < min || num > max) {
    return { ok: false, error: `${label} must be between ${min} and ${max}.` };
  }
  return { ok: true, value: num };
}

function parseDecimalNumber(raw: string, label: string, min: number, max: number): { ok: true; value: number } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: `${label} is required.` };
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num)) {
    return { ok: false, error: `${label} must be a valid number.` };
  }
  if (num < min || num > max) {
    return { ok: false, error: `${label} must be between ${min} and ${max}.` };
  }
  return { ok: true, value: num };
}

export function App() {
  const [pathname, setPathname] = useState<string>(() =>
    normalizePath(window.location.pathname)
  );

  const [personName, setPersonName] = useState('');
  const [age, setAge] = useState('45');
  const [gender, setGender] = useState<1 | 2>(1);
  const [height, setHeight] = useState('170');
  const [weight, setWeight] = useState('70');

  const [apHi, setApHi] = useState('120');
  const [apLo, setApLo] = useState('80');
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

  const [metrics, setMetrics] = useState<EvaluationMetricsData | null>(null);
  const [metricsLoading, setMetricsLoading] = useState(true);
  const [metricsError, setMetricsError] = useState<string | null>(null);

  const [datasetSummary, setDatasetSummary] = useState<DatasetSummaryData | null>(null);
  const [datasetLoading, setDatasetLoading] = useState(true);
  const [datasetError, setDatasetError] = useState<string | null>(null);

  const [savingPrediction, setSavingPrediction] = useState(false);
  const [savedPredictionId, setSavedPredictionId] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [historyItems, setHistoryItems] = useState<SavedPredictionRecord[]>([]);
  const [historyStorageMode, setHistoryStorageMode] = useState<'mongodb' | 'memory' | null>(null);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyErrorCode, setHistoryErrorCode] = useState<string | null>(null);
  const [historySuccess, setHistorySuccess] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [selectedHistoryItem, setSelectedHistoryItem] = useState<SavedPredictionRecord | null>(null);
  const [loadingDetailId, setLoadingDetailId] = useState<string | null>(null);
  const [selectedExplainId, setSelectedExplainId] = useState<string | null>(null);

  const activeRoute = getRouteByPath(pathname);

  // Client-side multi-page navigation using the browser History API.
  const navigate = useCallback((path: string) => {
    const normalized = normalizePath(path);
    if (normalizePath(window.location.pathname) !== normalized) {
      window.history.pushState({}, '', normalized);
    }
    setPathname(normalized);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    function handlePopState() {
      setPathname(normalizePath(window.location.pathname));
    }
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    document.title = `${activeRoute.title} | CardioPredict`;
  }, [activeRoute.title]);

  const loadMetrics = useCallback(async () => {
    setMetricsLoading(true);
    setMetricsError(null);
    try {
      const data = await fetchJson<EvaluationMetricsData>('/api/metrics', {
        timeoutMs: 30000,
        unreachableMessage: 'Unable to load model evaluation metrics.',
      });
      setMetrics(data);
    } catch (err) {
      const message =
        err instanceof ApiRequestError
          ? err.message
          : 'Unable to load model evaluation metrics.';
      setMetricsError(message);
    } finally {
      setMetricsLoading(false);
    }
  }, []);

  const loadDatasetSummary = useCallback(async () => {
    setDatasetLoading(true);
    setDatasetError(null);
    try {
      const data = await fetchJson<DatasetSummaryData>('/api/dataset', {
        timeoutMs: 30000,
        unreachableMessage: 'Unable to load dataset summary.',
      });
      setDatasetSummary(data);
    } catch (err) {
      const message =
        err instanceof ApiRequestError
          ? err.message
          : 'Unable to load dataset summary.';
      setDatasetError(message);
    } finally {
      setDatasetLoading(false);
    }
  }, []);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    setHistoryError(null);
    setHistoryErrorCode(null);
    try {
      const data = await fetchJson<{
        items?: SavedPredictionRecord[];
        storage?: 'mongodb' | 'memory';
      }>('/api/history', {
        timeoutMs: 15000,
        unreachableMessage: 'Unable to reach prediction history service.',
      });
      setHistoryItems(Array.isArray(data.items) ? data.items : []);
      setHistoryStorageMode(data.storage ?? null);
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setHistoryError(err.message);
        setHistoryErrorCode(err.code ?? null);
      } else {
        setHistoryError('Unable to reach prediction history service.');
        setHistoryErrorCode(null);
      }
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMetrics();
    void loadDatasetSummary();
    void loadHistory();
  }, [loadMetrics, loadDatasetSummary, loadHistory]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (loading) return;

    setError(null);
    setSaveError(null);
    setSavedPredictionId(null);

    const ageCheck = parseWholeNumber(age, 'Age', 18, 100);
    if (!ageCheck.ok) {
      setResult(null);
      setSubmittedInput(null);
      setError(ageCheck.error);
      return;
    }

    if (gender !== 1 && gender !== 2) {
      setResult(null);
      setSubmittedInput(null);
      setError('Gender must be 1 (Female) or 2 (Male).');
      return;
    }

    const heightCheck = parseWholeNumber(height, 'Height', 100, 230);
    if (!heightCheck.ok) {
      setResult(null);
      setSubmittedInput(null);
      setError(heightCheck.error);
      return;
    }

    const weightCheck = parseDecimalNumber(weight, 'Weight', 30, 250);
    if (!weightCheck.ok) {
      setResult(null);
      setSubmittedInput(null);
      setError(weightCheck.error);
      return;
    }

    const apHiCheck = parseWholeNumber(apHi, 'Systolic blood pressure', 70, 250);
    if (!apHiCheck.ok) {
      setResult(null);
      setSubmittedInput(null);
      setError(apHiCheck.error);
      return;
    }

    const apLoCheck = parseWholeNumber(apLo, 'Diastolic blood pressure', 40, 150);
    if (!apLoCheck.ok) {
      setResult(null);
      setSubmittedInput(null);
      setError(apLoCheck.error);
      return;
    }

    if (apHiCheck.value <= apLoCheck.value) {
      setResult(null);
      setSubmittedInput(null);
      setError('Systolic blood pressure must be greater than diastolic blood pressure.');
      return;
    }

    if (cholesterol !== 1 && cholesterol !== 2 && cholesterol !== 3) {
      setResult(null);
      setSubmittedInput(null);
      setError('Cholesterol category must be 1, 2, or 3.');
      return;
    }

    if (gluc !== 1 && gluc !== 2 && gluc !== 3) {
      setResult(null);
      setSubmittedInput(null);
      setError('Glucose category must be 1, 2, or 3.');
      return;
    }

    if ((smoke !== 0 && smoke !== 1) || (alco !== 0 && alco !== 1) || (active !== 0 && active !== 1)) {
      setResult(null);
      setSubmittedInput(null);
      setError('Smoking, alcohol intake, and physical activity must be 0 or 1.');
      return;
    }

    // Send strictly the 11 ANN features; personName is metadata only and never sent here.
    const payload: SubmittedPatientFeatures = {
      age: ageCheck.value,
      gender,
      height: heightCheck.value,
      weight: weightCheck.value,
      ap_hi: apHiCheck.value,
      ap_lo: apLoCheck.value,
      cholesterol,
      gluc,
      smoke,
      alco,
      active,
    };

    setLoading(true);
    try {
      const data = await fetchJson<PredictionOutput>('/api/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        timeoutMs: 25000,
        unreachableMessage: 'Unable to reach prediction service. Please confirm the backend server is running and try again.',
      });

      if (
        !data ||
        typeof data.probability !== 'number' ||
        !Number.isFinite(data.probability) ||
        (data.predicted !== 0 && data.predicted !== 1)
      ) {
        setResult(null);
        setSubmittedInput(null);
        setError('Prediction service returned an unexpected response format.');
        return;
      }

      const now = new Date();
      setResult(data);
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
    } catch (err) {
      setResult(null);
      setSubmittedInput(null);
      if (err instanceof ApiRequestError) {
        setError(err.message);
      } else {
        setError('Unable to reach prediction service.');
      }
    } finally {
      setLoading(false);
    }
  }

  // Saves prediction results and optional personName metadata only when the user clicks Save Prediction.
  async function handleSavePrediction() {
    if (!result || !submittedInput || savingPrediction || savedPredictionId) return;
    setSavingPrediction(true);
    setSaveError(null);
    setHistorySuccess(null);

    const trimmedName = personName.trim().slice(0, 80);

    try {
      const data = await fetchJson<{
        item?: SavedPredictionRecord;
        storage?: 'mongodb' | 'memory';
      }>('/api/history', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(trimmedName ? { personName: trimmedName } : {}),
          input: submittedInput,
          predicted: result.predicted,
          probability: result.probability,
          predictionTimestamp: predictionIsoTimestamp,
        }),
        timeoutMs: 15000,
        unreachableMessage: 'Unable to reach prediction history service.',
      });

      if (!data.item) {
        setSaveError('Prediction history service returned an unexpected response.');
      } else {
        setSavedPredictionId(data.item.predictionId);
        setHistoryItems((prev) => [data.item!, ...prev]);
        setHistoryStorageMode(data.storage ?? historyStorageMode);
        setHistoryError(null);
        setHistoryErrorCode(null);
        setHistorySuccess(
          data.storage === 'mongodb'
            ? 'Prediction saved to MongoDB Atlas.'
            : 'Prediction saved to temporary in-memory history (MongoDB Atlas is not configured or offline).'
        );
      }
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setSaveError(err.message);
      } else {
        setSaveError('Unable to reach prediction history service.');
      }
    } finally {
      setSavingPrediction(false);
    }
  }

  async function handleViewHistoryDetail(predictionId: string) {
    setLoadingDetailId(predictionId);
    setHistoryError(null);
    try {
      const data = await fetchJson<{
        item?: SavedPredictionRecord;
        storage?: 'mongodb' | 'memory';
      }>(`/api/history/${encodeURIComponent(predictionId)}`, {
        timeoutMs: 15000,
        unreachableMessage: 'Unable to fetch saved prediction details.',
      });

      if (!data.item) {
        setHistoryError('Failed to load saved prediction details.');
      } else {
        setSelectedHistoryItem(data.item);
        if (data.storage) setHistoryStorageMode(data.storage);
      }
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setHistoryError(err.message);
        setHistoryErrorCode(err.code ?? null);
      } else {
        setHistoryError('Unable to fetch saved prediction details.');
      }
    } finally {
      setLoadingDetailId(null);
    }
  }

  async function handleDeleteHistory(predictionId: string) {
    setDeletingId(predictionId);
    setHistoryError(null);
    setHistorySuccess(null);
    try {
      const data = await fetchJson<{ storage?: 'mongodb' | 'memory' }>(
        `/api/history/${encodeURIComponent(predictionId)}`,
        {
          method: 'DELETE',
          timeoutMs: 15000,
          unreachableMessage: 'Unable to delete saved prediction.',
        }
      );
      setHistoryItems((prev) => prev.filter((item) => item.predictionId !== predictionId));
      if (data.storage) setHistoryStorageMode(data.storage);
      if (selectedHistoryItem?.predictionId === predictionId) {
        setSelectedHistoryItem(null);
      }
      if (savedPredictionId === predictionId) {
        setSavedPredictionId(null);
      }
      setHistorySuccess('Saved prediction deleted.');
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setHistoryError(err.message);
        setHistoryErrorCode(err.code ?? null);
      } else {
        setHistoryError('Unable to delete saved prediction.');
      }
    } finally {
      setDeletingId(null);
    }
  }

  function renderActivePage() {
    switch (activeRoute.id) {
      case 'dashboard':
        return (
          <DashboardPage
            metrics={metrics}
            metricsLoading={metricsLoading}
            metricsError={metricsError}
            onRetryMetrics={() => void loadMetrics()}
            datasetInfo={datasetSummary}
            datasetLoading={datasetLoading}
            datasetError={datasetError}
            onRetryDataset={() => void loadDatasetSummary()}
            historyItems={historyItems}
            historyLoading={historyLoading}
            historyError={historyError}
            onNavigate={navigate}
          />
        );
      case 'predict':
        return (
          <PredictPage
            personName={personName}
            setPersonName={setPersonName}
            age={age}
            setAge={setAge}
            gender={gender}
            setGender={setGender}
            height={height}
            setHeight={setHeight}
            weight={weight}
            setWeight={setWeight}
            apHi={apHi}
            setApHi={setApHi}
            apLo={apLo}
            setApLo={setApLo}
            cholesterol={cholesterol}
            setCholesterol={setCholesterol}
            gluc={gluc}
            setGluc={setGluc}
            smoke={smoke}
            setSmoke={setSmoke}
            alco={alco}
            setAlco={setAlco}
            active={active}
            setActive={setActive}
            loading={loading}
            error={error}
            result={result}
            submittedInput={submittedInput}
            predictionTimestamp={predictionTimestamp}
            savingPrediction={savingPrediction}
            savedPredictionId={savedPredictionId}
            saveError={saveError}
            onSubmit={handleSubmit}
            onSavePrediction={handleSavePrediction}
          />
        );
      case 'evaluation':
        return (
          <EvaluationPage
            metrics={metrics}
            loading={metricsLoading}
            error={metricsError}
            onRetry={() => void loadMetrics()}
          />
        );
      case 'history':
        return (
          <HistoryPage
            items={historyItems}
            storageMode={historyStorageMode}
            loading={historyLoading}
            error={historyError}
            errorCode={historyErrorCode}
            successMessage={historySuccess}
            deletingId={deletingId}
            selectedItem={selectedHistoryItem}
            loadingDetailId={loadingDetailId}
            onRefresh={() => void loadHistory()}
            onViewDetail={handleViewHistoryDetail}
            onCloseDetail={() => setSelectedHistoryItem(null)}
            onDelete={handleDeleteHistory}
            onDismissSuccess={() => setHistorySuccess(null)}
            onExplain={(predictionId) => {
              setSelectedExplainId(predictionId);
              navigate('/explainability');
            }}
          />
        );
      case 'dataset':
        return (
          <DatasetExplorerPage
            summary={datasetSummary}
            summaryLoading={datasetLoading}
            summaryError={datasetError}
            onRetrySummary={() => void loadDatasetSummary()}
            onNavigate={navigate}
          />
        );
      case 'explainability':
        return (
          <ExplainableAIPage
            historyItems={historyItems}
            historyLoading={historyLoading}
            historyError={historyError}
            selectedPredictionId={selectedExplainId}
            onSelectPredictionId={setSelectedExplainId}
            onNavigate={navigate}
          />
        );
      case 'about':
        return (
          <AboutProjectPage
            metrics={metrics}
            metricsLoading={metricsLoading}
            metricsError={metricsError}
            onRetryMetrics={() => void loadMetrics()}
            datasetInfo={datasetSummary}
            datasetLoading={datasetLoading}
            datasetError={datasetError}
            onRetryDataset={() => void loadDatasetSummary()}
            onNavigate={navigate}
          />
        );
    }
  }

  return (
    <AppShell activeRoute={activeRoute} onNavigate={navigate}>
      {renderActivePage()}
    </AppShell>
  );
}

export default App;
