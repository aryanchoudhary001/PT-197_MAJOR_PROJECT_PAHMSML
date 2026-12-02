import type { FormEvent } from 'react';
import {
  PredictionInsights,
  type PredictionOutput,
  type SubmittedPatientFeatures,
} from '../components/PredictionInsights';

interface PredictPageProps {
  personName: string;
  setPersonName: (val: string) => void;
  age: string;
  setAge: (val: string) => void;
  gender: 1 | 2;
  setGender: (val: 1 | 2) => void;
  height: string;
  setHeight: (val: string) => void;
  weight: string;
  setWeight: (val: string) => void;
  apHi: string;
  setApHi: (val: string) => void;
  apLo: string;
  setApLo: (val: string) => void;
  cholesterol: 1 | 2 | 3;
  setCholesterol: (val: 1 | 2 | 3) => void;
  gluc: 1 | 2 | 3;
  setGluc: (val: 1 | 2 | 3) => void;
  smoke: 0 | 1;
  setSmoke: (val: 0 | 1) => void;
  alco: 0 | 1;
  setAlco: (val: 0 | 1) => void;
  active: 0 | 1;
  setActive: (val: 0 | 1) => void;
  loading: boolean;
  error: string | null;
  result: PredictionOutput | null;
  submittedInput: SubmittedPatientFeatures | null;
  predictionTimestamp: string;
  savingPrediction: boolean;
  savedPredictionId: string | null;
  saveError: string | null;
  onSubmit: (e: FormEvent) => void;
  onSavePrediction: () => void;
}

export function PredictPage({
  personName,
  setPersonName,
  age,
  setAge,
  gender,
  setGender,
  height,
  setHeight,
  weight,
  setWeight,
  apHi,
  setApHi,
  apLo,
  setApLo,
  cholesterol,
  setCholesterol,
  gluc,
  setGluc,
  smoke,
  setSmoke,
  alco,
  setAlco,
  active,
  setActive,
  loading,
  error,
  result,
  submittedInput,
  predictionTimestamp,
  savingPrediction,
  savedPredictionId,
  saveError,
  onSubmit,
  onSavePrediction,
}: PredictPageProps) {
  return (
    <div>
      <form
        noValidate
        onSubmit={onSubmit}
        className="rounded-xl border border-slate-200 bg-white p-6"
      >
        <div className="mb-6 border-b border-slate-200 pb-5">
          <div className="flex items-baseline justify-between gap-2">
            <label htmlFor="person_name" className="mb-1.5 block text-sm font-medium text-slate-800">
              Person Name <span className="font-normal text-slate-500">(optional)</span>
            </label>
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              {personName.length}/80
            </span>
          </div>
          <input
            id="person_name"
            type="text"
            maxLength={80}
            value={personName}
            onChange={(e) => setPersonName(e.target.value)}
            placeholder="Optional label for saved history (e.g., Patient A)"
            className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-[#0F172A] placeholder:text-slate-400 focus:border-[#DC2626] focus:bg-white focus:outline-none sm:max-w-md"
          />
          <p className="mt-1.5 text-xs text-slate-500">
            Metadata only — saved when you click Save Prediction and never passed to the ANN model.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="space-y-4">
            <div>
              <label htmlFor="age" className="mb-1.5 block text-sm font-medium text-slate-800">
                Age (years) <span className="text-xs font-normal text-slate-500">(18–100)</span>
              </label>
              <input
                id="age"
                type="number"
                inputMode="numeric"
                min={18}
                max={100}
                step={1}
                value={age}
                onChange={(e) => setAge(e.target.value)}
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
                Height (cm) <span className="text-xs font-normal text-slate-500">(100–230)</span>
              </label>
              <input
                id="height"
                type="number"
                inputMode="numeric"
                min={100}
                max={230}
                step={1}
                value={height}
                onChange={(e) => setHeight(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm tabular-nums focus:border-[#DC2626] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="weight" className="mb-1.5 block text-sm font-medium text-slate-800">
                Weight (kg) <span className="text-xs font-normal text-slate-500">(30–250)</span>
              </label>
              <input
                id="weight"
                type="number"
                inputMode="decimal"
                min={30}
                max={250}
                step="any"
                value={weight}
                onChange={(e) => setWeight(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm tabular-nums focus:border-[#DC2626] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label htmlFor="ap_hi" className="mb-1.5 block text-sm font-medium text-slate-800">
                Systolic BP (mmHg) <span className="text-xs font-normal text-slate-500">(70–250)</span>
              </label>
              <input
                id="ap_hi"
                type="number"
                inputMode="numeric"
                min={70}
                max={250}
                step={1}
                value={apHi}
                onChange={(e) => setApHi(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm tabular-nums focus:border-[#DC2626] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="ap_lo" className="mb-1.5 block text-sm font-medium text-slate-800">
                Diastolic BP (mmHg) <span className="text-xs font-normal text-slate-500">(40–150)</span>
              </label>
              <input
                id="ap_lo"
                type="number"
                inputMode="numeric"
                min={40}
                max={150}
                step={1}
                value={apLo}
                onChange={(e) => setApLo(e.target.value)}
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
            className="cursor-pointer rounded-md bg-[#DC2626] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#B91C1C] disabled:cursor-not-allowed disabled:opacity-60"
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
          personName={personName}
          onSavePrediction={onSavePrediction}
          savingPrediction={savingPrediction}
          savedPredictionId={savedPredictionId}
          saveError={saveError}
        />
      )}
    </div>
  );
}
