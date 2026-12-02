import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AppShell } from './components/AppShell';
import type { SavedPredictionRecord } from './components/PredictionHistory';
import type {
  PredictionOutput,
  SubmittedPatientFeatures,
} from './components/PredictionInsights';
import { AboutProjectPage } from './pages/AboutProjectPage';
import { DashboardPage } from './pages/DashboardPage';
import { DatasetExplorerPage } from './pages/DatasetExplorerPage';
import { EvaluationPage, type EvaluationMetricsData } from './pages/EvaluationPage';
import { ExplainableAIPage } from './pages/ExplainableAIPage';
import { HistoryPage } from './pages/HistoryPage';
import { PredictPage } from './pages/PredictPage';
import { getRouteByPath, normalizePath } from './routes';

export function App() {
  const [pathname, setPathname] = useState<string>(() =>
    normalizePath(window.location.pathname)
  );

  const [personName, setPersonName] = useState('');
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

  const [metrics, setMetrics] = useState<EvaluationMetricsData | null>(null);
  const [metricsLoading, setMetricsLoading] = useState(true);
  const [metricsError, setMetricsError] = useState<string | null>(null);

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
    let cancelled = false;
    setMetricsLoading(true);
    setMetricsError(null);

    fetch('/api/metrics')
      .then(async (res) => {
        if (!res.ok) {
          throw new Error('Failed to load model evaluation metrics.');
        }
        return (await res.json()) as EvaluationMetricsData;
      })
      .then((data) => {
        if (!cancelled) {
          setMetrics(data);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setMetricsError('Unable to load model evaluation metrics.');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setMetricsLoading(false);
        }
      });

    void loadHistory();

    return () => {
      cancelled = true;
    };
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

    // Send strictly the 11 ANN features; personName is metadata only and never sent here.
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

  // Saves prediction results and optional personName metadata only when the user clicks Save Prediction.
  async function handleSavePrediction() {
    if (!result || !submittedInput || savingPrediction || savedPredictionId) return;
    setSavingPrediction(true);
    setSaveError(null);
    setHistorySuccess(null);

    const trimmedName = personName.trim().slice(0, 80);

    try {
      const response = await fetch('/api/history', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...(trimmedName ? { personName: trimmedName } : {}),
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

  function renderActivePage() {
    switch (activeRoute.id) {
      case 'dashboard':
        return (
          <DashboardPage
            metrics={metrics}
            metricsLoading={metricsLoading}
            metricsError={metricsError}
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
          />
        );
      case 'history':
        return (
          <HistoryPage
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
            onExplain={(predictionId) => {
              setSelectedExplainId(predictionId);
              navigate('/explainability');
            }}
          />
        );
      case 'dataset':
        return <DatasetExplorerPage onNavigate={navigate} />;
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
