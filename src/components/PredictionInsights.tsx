import { useState } from 'react';

export interface SubmittedPatientFeatures {
  age: number;
  gender: 1 | 2;
  height: number;
  weight: number;
  ap_hi: number;
  ap_lo: number;
  cholesterol: 1 | 2 | 3;
  gluc: 1 | 2 | 3;
  smoke: 0 | 1;
  alco: 0 | 1;
  active: 0 | 1;
}

export interface PredictionOutput {
  probability: number;
  predicted: 0 | 1;
}

interface PredictionInsightsProps {
  result: PredictionOutput;
  input: SubmittedPatientFeatures;
  timestamp: string;
  personName?: string;
  onSavePrediction?: () => void;
  savingPrediction?: boolean;
  savedPredictionId?: string | null;
  saveError?: string | null;
}

const CHOLESTEROL_LABELS: Record<1 | 2 | 3, string> = {
  1: 'Normal',
  2: 'Above normal',
  3: 'Well above normal',
};

const GLUCOSE_LABELS: Record<1 | 2 | 3, string> = {
  1: 'Normal',
  2: 'Above normal',
  3: 'Well above normal',
};

export function PredictionInsights({
  result,
  input,
  timestamp,
  personName,
  onSavePrediction,
  savingPrediction = false,
  savedPredictionId = null,
  saveError = null,
}: PredictionInsightsProps) {
  const [showTechnical, setShowTechnical] = useState(false);
  const trimmedPersonName = personName?.trim() ?? '';

  const rawProbability = Number.isFinite(result.probability) ? result.probability : 0;
  const class1Prob = Math.min(1, Math.max(0, rawProbability));
  const class0Prob = 1 - class1Prob;
  const isClass1 = result.predicted === 1;

  const predictedClassProb = isClass1 ? class1Prob : class0Prob;
  const predictedPercent = (predictedClassProb * 100).toFixed(1);
  const class1Percent = (class1Prob * 100).toFixed(1);
  const class0Percent = (class0Prob * 100).toFixed(1);

  const inputSummaryRows: Array<{
    feature: keyof SubmittedPatientFeatures;
    label: string;
    encodedValue: string;
    interpretedValue: string;
    type: 'Numerical' | 'Categorical';
  }> = [
    {
      feature: 'age',
      label: 'Age',
      encodedValue: String(input.age),
      interpretedValue: `${input.age} years`,
      type: 'Numerical',
    },
    {
      feature: 'gender',
      label: 'Gender',
      encodedValue: String(input.gender),
      interpretedValue: input.gender === 1 ? 'Female' : 'Male',
      type: 'Categorical',
    },
    {
      feature: 'height',
      label: 'Height',
      encodedValue: String(input.height),
      interpretedValue: `${input.height} cm`,
      type: 'Numerical',
    },
    {
      feature: 'weight',
      label: 'Weight',
      encodedValue: String(input.weight),
      interpretedValue: `${input.weight} kg`,
      type: 'Numerical',
    },
    {
      feature: 'ap_hi',
      label: 'Systolic Blood Pressure',
      encodedValue: String(input.ap_hi),
      interpretedValue: `${input.ap_hi} mmHg`,
      type: 'Numerical',
    },
    {
      feature: 'ap_lo',
      label: 'Diastolic Blood Pressure',
      encodedValue: String(input.ap_lo),
      interpretedValue: `${input.ap_lo} mmHg`,
      type: 'Numerical',
    },
    {
      feature: 'cholesterol',
      label: 'Cholesterol',
      encodedValue: String(input.cholesterol),
      interpretedValue: CHOLESTEROL_LABELS[input.cholesterol],
      type: 'Categorical',
    },
    {
      feature: 'gluc',
      label: 'Glucose',
      encodedValue: String(input.gluc),
      interpretedValue: GLUCOSE_LABELS[input.gluc],
      type: 'Categorical',
    },
    {
      feature: 'smoke',
      label: 'Smoking',
      encodedValue: String(input.smoke),
      interpretedValue: input.smoke === 1 ? 'Yes' : 'No',
      type: 'Categorical',
    },
    {
      feature: 'alco',
      label: 'Alcohol Intake',
      encodedValue: String(input.alco),
      interpretedValue: input.alco === 1 ? 'Yes' : 'No',
      type: 'Categorical',
    },
    {
      feature: 'active',
      label: 'Physical Activity',
      encodedValue: String(input.active),
      interpretedValue: input.active === 1 ? 'Yes' : 'No',
      type: 'Categorical',
    },
  ];

  return (
    <section
      aria-labelledby="prediction-insights-heading"
      className="animate-insights-reveal mt-8 space-y-6"
    >
      {/* Section Header */}
      <div className="flex flex-col justify-between gap-2 border-b border-slate-200 pb-4 sm:flex-row sm:items-end">
        <div>
          <h3
            id="prediction-insights-heading"
            className="text-xl font-semibold tracking-tight text-[#0F172A]"
          >
            Prediction Insights
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            Dataset-based model classification for your entered health parameters
            {trimmedPersonName ? (
              <>
                {' · '}
                <span className="font-medium text-[#0F172A]">Label: {trimmedPersonName}</span>
              </>
            ) : null}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-xs text-slate-500 tabular-nums">
            <span>ANN Model</span>
            <span aria-hidden="true">·</span>
            <span>{timestamp}</span>
          </div>
          {onSavePrediction && (
            <button
              type="button"
              onClick={onSavePrediction}
              disabled={savingPrediction || Boolean(savedPredictionId)}
              className={`cursor-pointer rounded-md px-3.5 py-1.5 text-xs font-medium transition disabled:cursor-default ${
                savedPredictionId
                  ? 'border border-emerald-200 bg-emerald-50 text-[#065F46]'
                  : 'bg-[#0F172A] text-white hover:bg-slate-800 disabled:opacity-60'
              }`}
            >
              {savingPrediction
                ? 'Saving...'
                : savedPredictionId
                  ? 'Saved to History'
                  : 'Save Prediction'}
            </button>
          )}
        </div>
      </div>

      {saveError && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900">
          {saveError}
        </div>
      )}

      {savedPredictionId && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900">
          Prediction saved to MongoDB History (ID:{' '}
          <span className="font-mono font-medium">{savedPredictionId}</span>).
        </div>
      )}

      {/* Section A: Understand Your Result */}
      <div
        className={`rounded-xl border p-6 sm:p-7 ${
          isClass1
            ? 'border-red-200 bg-red-50/40'
            : 'border-emerald-200 bg-emerald-50/40'
        }`}
      >
        <div className="flex items-start gap-4">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border bg-white ${
              isClass1
                ? 'border-red-200 text-[#DC2626]'
                : 'border-emerald-200 text-[#059669]'
            }`}
            aria-hidden="true"
          >
            {isClass1 ? (
              <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="9" />
                <line x1="12" y1="8" x2="12" y2="12.5" strokeLinecap="round" />
                <circle cx="12" cy="16" r="0.8" fill="currentColor" />
              </svg>
            ) : (
              <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="9" />
                <path d="M8.5 12.5l2.3 2.3 4.7-5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-slate-600">
              Understand Your Result ·{' '}
              {isClass1
                ? 'Model Prediction: Disease-Present Dataset Class'
                : 'Model Prediction: Disease-Absent Dataset Class'}
            </p>
            <h4
              className={`mt-1 text-2xl font-bold tracking-tight sm:text-[1.75rem] ${
                isClass1 ? 'text-[#991B1B]' : 'text-[#065F46]'
              }`}
            >
              {isClass1 ? 'Disease-Present Label Predicted' : 'No Disease Label Predicted'}
            </h4>
            <p className="mt-2.5 text-sm leading-relaxed text-[#0F172A] sm:text-[15px]">
              {isClass1
                ? 'According to the labels in the Kaggle dataset, the model classified this input into the category where cardiovascular disease is present.'
                : 'According to the labels in the Kaggle dataset, the model classified this input into the category where cardiovascular disease is absent.'}
            </p>
          </div>
        </div>

        {/* Simple Horizontal Probability Bar */}
        <div className="mt-6 rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-baseline">
            <span className="text-sm font-medium text-[#0F172A]">
              Model probability for predicted dataset class
            </span>
            <span
              className={`font-mono text-xl font-bold tabular-nums ${
                isClass1 ? 'text-[#DC2626]' : 'text-[#059669]'
              }`}
            >
              Model probability for Class {result.predicted}: {predictedPercent}%
            </span>
          </div>

          <div
            className="mt-3 h-3 w-full overflow-hidden rounded-full bg-slate-100"
            role="progressbar"
            aria-valuenow={Number(predictedPercent)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Model probability for Class ${result.predicted}: ${predictedPercent}%`}
          >
            <div
              className={`h-full rounded-full transition-[width] duration-500 ease-out ${
                isClass1 ? 'bg-[#DC2626]' : 'bg-[#059669]'
              }`}
              style={{ width: `${predictedPercent}%` }}
            />
          </div>

          <p className="mt-3 text-xs leading-relaxed text-slate-600">
            This percentage is generated by the Artificial Neural Network (ANN) for the predicted dataset category. It represents the model&apos;s output for the dataset category and is not a medically validated estimate of your personal heart disease risk.
          </p>
        </div>

        {/* Visible Academic Medical Disclaimer */}
        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-950">
          CardioPredict is an academic machine learning demonstration based on a Kaggle dataset. Its output is a dataset-based classification and is not a validated personal clinical risk assessment, diagnosis, or medical advice.
        </div>
      </div>

      {/* Section B: Collapsible Technical Model Details */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <button
          type="button"
          onClick={() => setShowTechnical((prev) => !prev)}
          aria-expanded={showTechnical}
          aria-controls="technical-details-panel"
          className="flex w-full cursor-pointer items-center justify-between gap-4 px-6 py-4 text-left transition-colors hover:bg-slate-50"
        >
          <div>
            <span className="block text-sm font-semibold text-[#0F172A]">
              Technical Details — For Project Evaluation
            </span>
            <span className="mt-0.5 block text-xs text-slate-500">
              Class encoding, Class 0 / Class 1 probabilities, classification threshold, and dataset metadata
            </span>
          </div>
          <span className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-slate-600">
            <span>{showTechnical ? 'Hide' : 'Show'}</span>
            <svg
              className={`h-4 w-4 transition-transform duration-200 ${
                showTechnical ? 'rotate-180' : ''
              }`}
              viewBox="0 0 20 20"
              fill="currentColor"
              aria-hidden="true"
            >
              <path
                fillRule="evenodd"
                d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                clipRule="evenodd"
              />
            </svg>
          </span>
        </button>

        {showTechnical && (
          <div
            id="technical-details-panel"
            className="border-t border-slate-200 px-6 py-5"
          >
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              <div>
                <h5 className="text-xs font-semibold tracking-wide text-slate-500">
                  Target Encoding &amp; Probabilities
                </h5>
                <dl className="mt-3 divide-y divide-slate-100 border-y border-slate-100 text-sm">
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <div>
                      <dt className="font-mono text-xs font-semibold text-[#0F172A]">
                        Class 0 (cardio = 0)
                      </dt>
                      <dd className="text-xs text-slate-600">
                        Cardiovascular disease absent
                      </dd>
                    </div>
                    <span className="font-mono text-sm font-semibold tabular-nums text-[#0F172A]">
                      {class0Percent}%
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <div>
                      <dt className="font-mono text-xs font-semibold text-[#DC2626]">
                        Class 1 (cardio = 1)
                      </dt>
                      <dd className="text-xs text-slate-600">
                        Cardiovascular disease present
                      </dd>
                    </div>
                    <span className="font-mono text-sm font-semibold tabular-nums text-[#DC2626]">
                      {class1Percent}%
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="text-xs text-slate-600">Classification threshold</dt>
                    <dd className="font-mono text-xs font-medium tabular-nums text-[#0F172A]">
                      0.500 (50.0% on Class 1)
                    </dd>
                  </div>
                </dl>
              </div>

              <div>
                <h5 className="text-xs font-semibold tracking-wide text-slate-500">
                  Model &amp; Dataset Information
                </h5>
                <dl className="mt-3 divide-y divide-slate-100 border-y border-slate-100 text-xs">
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="text-slate-600">Model type</dt>
                    <dd className="font-medium text-[#0F172A]">
                      ANN (MLPClassifier 32, 16 + StandardScaler)
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="text-slate-600">Dataset filename</dt>
                    <dd className="font-mono font-medium text-[#0F172A]">cardio_train_21a705d2.csv</dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="text-slate-600">Target column</dt>
                    <dd className="font-mono font-medium text-[#0F172A]">cardio (0 / 1)</dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="text-slate-600">Prediction timestamp</dt>
                    <dd className="font-mono tabular-nums text-[#0F172A]">{timestamp}</dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Preserved Input Summary Table */}
      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col justify-between gap-1 border-b border-slate-200 px-6 py-4 sm:flex-row sm:items-center">
          <div>
            <h4 className="text-sm font-semibold text-[#0F172A]">
              Model Input Summary
            </h4>
            <p className="text-xs text-slate-500">
              Exact 11-feature vector passed in dataset order to the ANN model
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            11 features
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                <th className="px-6 py-2.5">Dataset Column</th>
                <th className="px-4 py-2.5">Parameter</th>
                <th className="px-4 py-2.5">Feature Type</th>
                <th className="px-4 py-2.5">Entered / Decoded Value</th>
                <th className="px-6 py-2.5 text-right">Encoded Model Input</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {inputSummaryRows.map((row) => (
                <tr key={row.feature} className="hover:bg-slate-50/70">
                  <td className="px-6 py-2.5 font-mono text-xs font-medium text-[#0F172A]">
                    {row.feature}
                  </td>
                  <td className="px-4 py-2.5 text-slate-700">{row.label}</td>
                  <td className="px-4 py-2.5 text-xs text-slate-500">{row.type}</td>
                  <td className="px-4 py-2.5 font-medium text-[#0F172A] tabular-nums">
                    {row.interpretedValue}
                  </td>
                  <td className="px-6 py-2.5 text-right font-mono text-xs tabular-nums text-slate-700">
                    {row.encodedValue}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
