import { useCallback, useEffect, useState } from 'react';
import {
  FeatureImportanceChart,
  type FeatureImportanceItemData,
} from '../components/FeatureImportanceChart';
import type { SavedPredictionRecord } from '../components/PredictionHistory';
import type { SubmittedPatientFeatures } from '../components/PredictionInsights';
import { ApiRequestError, fetchJson } from '../utils/api';

interface ExplainabilityResponse {
  method: string;
  baseline_roc_auc: number;
  baseline_accuracy: number;
  test_records: number;
  repeats: number;
  seed: number;
  features: FeatureImportanceItemData[];
}

interface ExplainableAIPageProps {
  historyItems: SavedPredictionRecord[];
  historyLoading: boolean;
  historyError: string | null;
  selectedPredictionId: string | null;
  onSelectPredictionId: (id: string | null) => void;
  onNavigate: (path: string) => void;
}

const LEVEL_TEXT: Record<1 | 2 | 3, string> = {
  1: 'Normal (1)',
  2: 'Above normal (2)',
  3: 'Well above normal (3)',
};

function formatInputValue(
  feature: keyof SubmittedPatientFeatures,
  input: SubmittedPatientFeatures
): string {
  switch (feature) {
    case 'age':
      return `${input.age} years`;
    case 'gender':
      return input.gender === 1 ? 'Female (1)' : 'Male (2)';
    case 'height':
      return `${input.height} cm`;
    case 'weight':
      return `${input.weight} kg`;
    case 'ap_hi':
      return `${input.ap_hi} mmHg`;
    case 'ap_lo':
      return `${input.ap_lo} mmHg`;
    case 'cholesterol':
      return LEVEL_TEXT[input.cholesterol];
    case 'gluc':
      return LEVEL_TEXT[input.gluc];
    case 'smoke':
      return input.smoke === 1 ? 'Yes (1)' : 'No (0)';
    case 'alco':
      return input.alco === 1 ? 'Yes (1)' : 'No (0)';
    case 'active':
      return input.active === 1 ? 'Yes (1)' : 'No (0)';
  }
}

const PREDICTION_STEPS = [
  {
    step: 1,
    title: 'The user enters health information',
    detail:
      'On the Predict page, the user enters 11 clinical and lifestyle values (age, gender, height, weight, ap_hi, ap_lo, cholesterol, gluc, smoke, alco, active). Optional Person Name is stored as metadata only and is never sent to the model.',
  },
  {
    step: 2,
    title: 'The input values are checked and prepared',
    detail:
      'The backend verifies that all 11 values are valid numbers and checks that systolic blood pressure (ap_hi) is greater than diastolic blood pressure (ap_lo), then arranges them in exact dataset column order.',
  },
  {
    step: 3,
    title: 'The StandardScaler converts the values into a suitable scale',
    detail:
      'Each value is standardized using (value - training_mean) / training_std computed from the 80% training split so large numbers (like blood pressure) and binary flags (0/1) are balanced.',
  },
  {
    step: 4,
    title: 'The ANN processes the information through its layers',
    detail:
      'The scaled 11-feature vector passes through Dense(32, ReLU), then Dense(16, ReLU), and finally a single output neuron with a Sigmoid activation function.',
  },
  {
    step: 5,
    title: 'The model calculates the probability of each class',
    detail:
      'The Sigmoid output gives the probability for Class 1 (cardio = 1), and Class 0 probability is 1 - Class 1. If Class 1 probability is >= 0.50, predicted class is 1; otherwise 0.',
  },
  {
    step: 6,
    title: 'The final result is shown to the user',
    detail:
      'Prediction Insights displays the predicted class, probability bar, and 11-feature summary. Nothing is saved unless the user explicitly clicks Save Prediction.',
  },
];

export function ExplainableAIPage({
  historyItems,
  historyLoading,
  historyError,
  selectedPredictionId,
  onSelectPredictionId,
  onNavigate,
}: ExplainableAIPageProps) {
  const [data, setData] = useState<ExplainabilityResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadImportance = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const json = await fetchJson<ExplainabilityResponse>('/api/explainability', {
        timeoutMs: 30000,
        unreachableMessage: 'Unable to load feature importance from the ANN backend.',
      });
      setData(json);
    } catch (err) {
      const msg =
        err instanceof ApiRequestError
          ? err.message
          : 'Unable to load feature importance from the ANN backend.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadImportance();
  }, [loadImportance]);

  // Automatically pick the newest saved prediction if none is selected yet.
  const effectiveSelectedId =
    selectedPredictionId ?? (historyItems.length > 0 ? historyItems[0].predictionId : null);

  const selectedRecord = effectiveSelectedId
    ? historyItems.find((item) => item.predictionId === effectiveSelectedId) ?? null
    : null;

  const isSelectedMissing =
    Boolean(selectedPredictionId) && !historyLoading && !selectedRecord;

  return (
    <div className="space-y-8">
      {/* Intro Banner */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-lg font-semibold text-[#0F172A]">
          Understanding How the ANN Model Evaluates Health Inputs
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Artificial Neural Networks combine multiple weighted connections across hidden layers, so it is helpful to inspect which of the 11 input features the trained CardioPredict ANN relies on most when making predictions on the held-out test dataset.
        </p>
      </section>

      {/* Feature Importance Chart & Explanation */}
      <section aria-labelledby="feature-importance-heading" className="space-y-4">
        <div>
          <h2 id="feature-importance-heading" className="text-lg font-semibold text-[#0F172A]">
            Global Feature Importance
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Calculated using the actual trained ANN model on the 20% held-out test split (never the training split).
          </p>
        </div>

        {loading && !data && (
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
            Calculating Permutation Feature Importance on held-out test records...
          </div>
        )}

        {error && !data && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-900">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void loadImportance()}
              className="cursor-pointer rounded-md border border-red-300 bg-white px-3 py-1.5 text-xs font-medium text-red-900 hover:bg-red-100"
            >
              Retry
            </button>
          </div>
        )}

        {data && (
          <>
            <FeatureImportanceChart
              features={data.features}
              baselineRocAuc={data.baseline_roc_auc}
              baselineAccuracy={data.baseline_accuracy}
              testRecords={data.test_records}
              repeats={data.repeats}
            />

            <div className="rounded-xl border border-slate-200 bg-white p-6">
              <h3 className="text-sm font-semibold text-[#0F172A]">
                What Permutation Feature Importance Means
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                Permutation Feature Importance checks how much the model&apos;s performance changes when one feature&apos;s values are mixed up across the test records. If shuffling a feature causes the model&apos;s ROC-AUC score to drop significantly, that feature is considered more important for the model.
              </p>
              <p className="mt-2 text-xs leading-relaxed text-slate-500">
                Method used: <span className="font-mono text-[#0F172A]">{data.method}</span> · Held-out test rows:{' '}
                <span className="font-mono tabular-nums text-[#0F172A]">
                  {data.test_records.toLocaleString()}
                </span>{' '}
                · Repeats per feature:{' '}
                <span className="font-mono tabular-nums text-[#0F172A]">{data.repeats}</span>
              </p>
            </div>
          </>
        )}
      </section>

      {/* How the Model Makes a Prediction */}
      <section
        aria-labelledby="how-model-predicts-heading"
        className="rounded-xl border border-slate-200 bg-white p-6"
      >
        <h2 id="how-model-predicts-heading" className="text-lg font-semibold text-[#0F172A]">
          How the Model Makes a Prediction
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Exact step-by-step pipeline executed when you submit the prediction form:
        </p>

        <ol className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
          {PREDICTION_STEPS.map((item) => (
            <li
              key={item.step}
              className="rounded-lg border border-slate-200 bg-slate-50 p-4"
            >
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0F172A] font-mono text-xs font-semibold text-white">
                  {item.step}
                </span>
                <h3 className="text-sm font-semibold text-[#0F172A]">{item.title}</h3>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">{item.detail}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Saved Prediction Explanation */}
      <section
        aria-labelledby="saved-prediction-explanation-heading"
        className="rounded-xl border border-slate-200 bg-white p-6"
      >
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-4 sm:flex-row sm:items-end">
          <div>
            <h2
              id="saved-prediction-explanation-heading"
              className="text-lg font-semibold text-[#0F172A]"
            >
              Explain a Saved Prediction
            </h2>
            <p className="mt-1 text-xs text-slate-600">
              Inspect the 11 saved input values of a record from Prediction History alongside the ANN&apos;s most influential features (no new prediction is created).
            </p>
          </div>

          {historyItems.length > 0 && (
            <div className="w-full sm:w-80">
              <label
                htmlFor="xai-history-select"
                className="mb-1 block text-xs font-medium text-slate-600"
              >
                Select a saved prediction
              </label>
              <select
                id="xai-history-select"
                value={selectedRecord?.predictionId ?? ''}
                onChange={(e) => onSelectPredictionId(e.target.value || null)}
                className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-[#0F172A] focus:border-[#DC2626] focus:bg-white focus:outline-none"
              >
                {historyItems.map((item) => {
                  const labelName = item.personName ? item.personName : 'Unnamed Record';
                  const pct = (item.classProbabilities.predicted * 100).toFixed(1);
                  return (
                    <option key={item.predictionId} value={item.predictionId}>
                      {labelName} — Class {item.predictedClass} ({pct}%)
                    </option>
                  );
                })}
              </select>
            </div>
          )}
        </div>

        {historyLoading && historyItems.length === 0 && (
          <p className="mt-4 text-sm text-slate-500">Loading saved predictions from history...</p>
        )}

        {!historyLoading && historyError && historyItems.length === 0 && (
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
            Saved prediction history is currently unavailable ({historyError}).
          </div>
        )}

        {!historyLoading && !historyError && historyItems.length === 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
            <span>
              No saved predictions are available yet. Run a prediction and click Save Prediction to inspect it here.
            </span>
            <button
              type="button"
              onClick={() => onNavigate('/predict')}
              className="cursor-pointer rounded-md bg-[#DC2626] px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-[#B91C1C]"
            >
              Go to Predict
            </button>
          </div>
        )}

        {isSelectedMissing && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
            <span>The selected saved prediction is unavailable or may have been deleted.</span>
            <button
              type="button"
              onClick={() => onSelectPredictionId(null)}
              className="cursor-pointer rounded-md border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-950 hover:bg-amber-100"
            >
              Show Latest Available
            </button>
          </div>
        )}

        {selectedRecord && (
          <div className="mt-5 space-y-5">
            {/* Saved Output Summary */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-medium uppercase text-slate-500">Record Label</p>
                <p className="mt-1 text-sm font-semibold text-[#0F172A]">
                  {selectedRecord.personName ? selectedRecord.personName : 'Unnamed Record'}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                  ID: {selectedRecord.predictionId.slice(0, 8)}...
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-medium uppercase text-slate-500">Saved Model Class</p>
                <p
                  className={`mt-1 text-sm font-semibold ${
                    selectedRecord.predictedClass === 1 ? 'text-[#991B1B]' : 'text-[#065F46]'
                  }`}
                >
                  Class {selectedRecord.predictedClass} —{' '}
                  {selectedRecord.predictedClass === 1 ? 'Disease-Present' : 'No Disease'}
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                  Threshold: {selectedRecord.modelInfo.threshold.toFixed(2)}
                </p>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-medium uppercase text-slate-500">Saved Probabilities</p>
                <p className="mt-1 font-mono text-sm font-semibold tabular-nums text-[#0F172A]">
                  Class 1: {(selectedRecord.classProbabilities.class1 * 100).toFixed(1)}%
                </p>
                <p className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                  Class 0: {(selectedRecord.classProbabilities.class0 * 100).toFixed(1)}%
                </p>
              </div>
            </div>

            {/* Saved Input Values Ordered by Global Model Importance */}
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="px-4 py-2.5">Importance Rank</th>
                    <th className="px-4 py-2.5">Feature</th>
                    <th className="px-4 py-2.5">Saved Input Value</th>
                    <th className="px-4 py-2.5 text-right">Global Model Share</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {!data && (
                    <tr>
                      <td colSpan={4} className="px-4 py-4 text-center text-slate-500">
                        {loading
                          ? 'Loading global feature importance...'
                          : error ?? 'Feature importance data is currently unavailable.'}
                      </td>
                    </tr>
                  )}
                  {(data?.features ?? []).map((feat, idx) => {
                    const key = feat.feature as keyof SubmittedPatientFeatures;
                    const valueText = formatInputValue(key, selectedRecord.inputFeatures);
                    return (
                      <tr key={feat.feature} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5 font-mono text-slate-500 tabular-nums">
                          #{idx + 1}
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="font-mono font-semibold text-[#0F172A]">
                            {feat.feature}
                          </span>{' '}
                          <span className="text-slate-600">({feat.label})</span>
                        </td>
                        <td className="px-4 py-2.5 font-medium text-[#0F172A] tabular-nums">
                          {valueText}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-700">
                          {feat.relativeSharePct.toFixed(1)}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Safety & Academic Causation Disclaimer */}
      <section className="rounded-xl border border-amber-200 bg-amber-50 p-5 text-xs leading-relaxed text-amber-950">
        <p className="font-semibold">Model Influence vs. Medical Causation</p>
        <p className="mt-1">
          Feature importance shows how strongly each input affects the ANN&apos;s predictions on the Kaggle dataset—it does <strong>not</strong> prove medical causation. CardioPredict is an academic machine learning demonstration and is not a medical diagnosis system.
        </p>
      </section>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => onNavigate('/predict')}
          className="cursor-pointer rounded-md bg-[#DC2626] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#B91C1C]"
        >
          Open Prediction Form
        </button>
        <button
          type="button"
          onClick={() => onNavigate('/history')}
          className="cursor-pointer rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
        >
          View Prediction History
        </button>
      </div>
    </div>
  );
}
