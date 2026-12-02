import { useMemo, useState, type MouseEvent } from 'react';

export interface RocPoint {
  fpr: number;
  tpr: number;
  threshold: number;
}

export interface PrPoint {
  recall: number;
  precision: number;
  threshold: number;
}

interface EvaluationChartsProps {
  rocCurve: RocPoint[];
  prCurve: PrPoint[];
  rocAuc: number;
  precision: number;
  recall: number;
  testRecords: number;
  positiveCount: number;
}

const CHART_WIDTH = 520;
const CHART_HEIGHT = 330;
const MARGIN = { top: 20, right: 24, bottom: 52, left: 56 };
const PLOT_W = CHART_WIDTH - MARGIN.left - MARGIN.right;
const PLOT_H = CHART_HEIGHT - MARGIN.top - MARGIN.bottom;
const TICKS = [0, 0.2, 0.4, 0.6, 0.8, 1.0];

function toSvgX(val: number): number {
  return MARGIN.left + Math.min(1, Math.max(0, val)) * PLOT_W;
}

function toSvgY(val: number): number {
  return MARGIN.top + (1 - Math.min(1, Math.max(0, val))) * PLOT_H;
}

function findNearestIndex<T>(
  points: T[],
  targetX: number,
  targetY: number,
  getX: (p: T) => number,
  getY: (p: T) => number
): number | null {
  if (points.length === 0) return null;
  let bestIdx = 0;
  let bestDist = Infinity;
  for (let i = 0; i < points.length; i++) {
    const dx = getX(points[i]) - targetX;
    const dy = getY(points[i]) - targetY;
    const dist = dx * dx + dy * dy;
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function EvaluationCharts({
  rocCurve,
  prCurve,
  rocAuc,
  precision,
  recall,
  testRecords,
  positiveCount,
}: EvaluationChartsProps) {
  const [rocHoverIdx, setRocHoverIdx] = useState<number | null>(null);
  const [prHoverIdx, setPrHoverIdx] = useState<number | null>(null);

  const rocPath = useMemo(() => {
    if (rocCurve.length === 0) return '';
    return rocCurve
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toSvgX(p.fpr).toFixed(2)} ${toSvgY(p.tpr).toFixed(2)}`)
      .join(' ');
  }, [rocCurve]);

  const rocAreaPath = useMemo(() => {
    if (rocCurve.length === 0) return '';
    const first = rocCurve[0];
    const last = rocCurve[rocCurve.length - 1];
    return `${rocPath} L ${toSvgX(last.fpr).toFixed(2)} ${toSvgY(0).toFixed(2)} L ${toSvgX(first.fpr).toFixed(2)} ${toSvgY(0).toFixed(2)} Z`;
  }, [rocCurve, rocPath]);

  const prPath = useMemo(() => {
    if (prCurve.length === 0) return '';
    return prCurve
      .map(
        (p, i) =>
          `${i === 0 ? 'M' : 'L'} ${toSvgX(p.recall).toFixed(2)} ${toSvgY(p.precision).toFixed(2)}`
      )
      .join(' ');
  }, [prCurve]);

  const prAreaPath = useMemo(() => {
    if (prCurve.length === 0) return '';
    const first = prCurve[0];
    const last = prCurve[prCurve.length - 1];
    return `${prPath} L ${toSvgX(last.recall).toFixed(2)} ${toSvgY(0).toFixed(2)} L ${toSvgX(first.recall).toFixed(2)} ${toSvgY(0).toFixed(2)} Z`;
  }, [prCurve, prPath]);

  const prevalence = testRecords > 0 ? positiveCount / testRecords : 0.5;

  function handleChartMouseMove(
    e: MouseEvent<SVGSVGElement>,
    kind: 'roc' | 'pr'
  ) {
    const svg = e.currentTarget;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const svgX = ((e.clientX - rect.left) / rect.width) * CHART_WIDTH;
    const svgY = ((e.clientY - rect.top) / rect.height) * CHART_HEIGHT;

    const normX = Math.min(1, Math.max(0, (svgX - MARGIN.left) / PLOT_W));
    const normY = Math.min(1, Math.max(0, 1 - (svgY - MARGIN.top) / PLOT_H));

    if (kind === 'roc') {
      setRocHoverIdx(
        findNearestIndex(rocCurve, normX, normY, (p) => p.fpr, (p) => p.tpr)
      );
    } else {
      setPrHoverIdx(
        findNearestIndex(prCurve, normX, normY, (p) => p.recall, (p) => p.precision)
      );
    }
  }

  const activeRoc = rocHoverIdx !== null ? rocCurve[rocHoverIdx] : null;
  const activePr = prHoverIdx !== null ? prCurve[prHoverIdx] : null;

  return (
    <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* ROC Curve Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
          <div>
            <h4 className="text-base font-semibold text-[#0F172A]">
              Receiver Operating Characteristic (ROC) Curve
            </h4>
            <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
              Held-out test predictions (n = {testRecords.toLocaleString()})
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
            <span className="inline-flex items-center gap-1.5 text-[#0F172A]">
              <span className="inline-block h-0.5 w-3.5 bg-[#DC2626]" />
              ANN (AUC = {rocAuc.toFixed(3)})
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-500">
              <span className="inline-block h-0.5 w-3.5 border-t-2 border-dashed border-slate-400" />
              Random (0.500)
            </span>
          </div>
        </div>

        <div className="relative mt-4">
          <svg
            viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
            className="h-auto w-full select-none"
            role="img"
            aria-label={`ROC curve with area under curve ${rocAuc.toFixed(3)}`}
            onMouseMove={(e) => handleChartMouseMove(e, 'roc')}
            onMouseLeave={() => setRocHoverIdx(null)}
          >
            {/* Gridlines & Ticks */}
            {TICKS.map((t) => {
              const x = toSvgX(t);
              const y = toSvgY(t);
              return (
                <g key={t}>
                  <line
                    x1={MARGIN.left}
                    y1={y}
                    x2={MARGIN.left + PLOT_W}
                    y2={y}
                    stroke={t === 0 ? '#CBD5E1' : '#F1F5F9'}
                    strokeWidth="1"
                  />
                  <line
                    x1={x}
                    y1={MARGIN.top}
                    x2={x}
                    y2={MARGIN.top + PLOT_H}
                    stroke={t === 0 ? '#CBD5E1' : '#F1F5F9'}
                    strokeWidth="1"
                  />
                  <text
                    x={MARGIN.left - 10}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-slate-500 font-mono text-[11px] tabular-nums"
                  >
                    {t.toFixed(1)}
                  </text>
                  <text
                    x={x}
                    y={MARGIN.top + PLOT_H + 18}
                    textAnchor="middle"
                    className="fill-slate-500 font-mono text-[11px] tabular-nums"
                  >
                    {t.toFixed(1)}
                  </text>
                </g>
              );
            })}

            {/* Axes */}
            <line
              x1={MARGIN.left}
              y1={MARGIN.top}
              x2={MARGIN.left}
              y2={MARGIN.top + PLOT_H}
              stroke="#94A3B8"
              strokeWidth="1.25"
            />
            <line
              x1={MARGIN.left}
              y1={MARGIN.top + PLOT_H}
              x2={MARGIN.left + PLOT_W}
              y2={MARGIN.top + PLOT_H}
              stroke="#94A3B8"
              strokeWidth="1.25"
            />

            {/* Axis Labels */}
            <text
              x={MARGIN.left + PLOT_W / 2}
              y={CHART_HEIGHT - 10}
              textAnchor="middle"
              className="fill-[#0F172A] text-[12px] font-medium"
            >
              False Positive Rate (FPR)
            </text>
            <text
              x={16}
              y={MARGIN.top + PLOT_H / 2}
              textAnchor="middle"
              transform={`rotate(-90 16 ${MARGIN.top + PLOT_H / 2})`}
              className="fill-[#0F172A] text-[12px] font-medium"
            >
              True Positive Rate (TPR)
            </text>

            {/* Random Classification Diagonal Baseline */}
            <line
              x1={toSvgX(0)}
              y1={toSvgY(0)}
              x2={toSvgX(1)}
              y2={toSvgY(1)}
              stroke="#94A3B8"
              strokeWidth="1.5"
              strokeDasharray="5 5"
            />

            {/* Shaded Area Under ROC */}
            {rocAreaPath && <path d={rocAreaPath} fill="rgba(220, 38, 38, 0.08)" />}

            {/* Actual ROC Curve */}
            {rocPath && (
              <path
                d={rocPath}
                fill="none"
                stroke="#DC2626"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}

            {/* Interactive Hover Crosshair & Tooltip */}
            {activeRoc && (
              <g>
                <line
                  x1={toSvgX(activeRoc.fpr)}
                  y1={MARGIN.top}
                  x2={toSvgX(activeRoc.fpr)}
                  y2={MARGIN.top + PLOT_H}
                  stroke="#0F172A"
                  strokeOpacity="0.25"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <line
                  x1={MARGIN.left}
                  y1={toSvgY(activeRoc.tpr)}
                  x2={MARGIN.left + PLOT_W}
                  y2={toSvgY(activeRoc.tpr)}
                  stroke="#0F172A"
                  strokeOpacity="0.25"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <circle
                  cx={toSvgX(activeRoc.fpr)}
                  cy={toSvgY(activeRoc.tpr)}
                  r="5"
                  fill="#DC2626"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
                {(() => {
                  const cx = toSvgX(activeRoc.fpr);
                  const cy = toSvgY(activeRoc.tpr);
                  const boxW = 148;
                  const boxH = 58;
                  const boxX = cx + boxW + 14 > MARGIN.left + PLOT_W ? cx - boxW - 10 : cx + 10;
                  const boxY = cy - boxH - 10 < MARGIN.top ? cy + 10 : cy - boxH - 10;
                  return (
                    <g>
                      <rect
                        x={boxX}
                        y={boxY}
                        width={boxW}
                        height={boxH}
                        rx="6"
                        fill="#0F172A"
                      />
                      <text
                        x={boxX + 10}
                        y={boxY + 18}
                        className="fill-white font-mono text-[11px] tabular-nums"
                      >
                        TPR: {activeRoc.tpr.toFixed(3)}
                      </text>
                      <text
                        x={boxX + 10}
                        y={boxY + 34}
                        className="fill-slate-200 font-mono text-[11px] tabular-nums"
                      >
                        FPR: {activeRoc.fpr.toFixed(3)}
                      </text>
                      <text
                        x={boxX + 10}
                        y={boxY + 50}
                        className="fill-slate-300 font-mono text-[10px] tabular-nums"
                      >
                        Threshold: {activeRoc.threshold.toFixed(3)}
                      </text>
                    </g>
                  );
                })()}
              </g>
            )}
          </svg>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600 font-mono tabular-nums">
          <span>
            {activeRoc
              ? `Hovered point — TPR: ${activeRoc.tpr.toFixed(3)} · FPR: ${activeRoc.fpr.toFixed(3)} · Threshold: ${activeRoc.threshold.toFixed(3)}`
              : `Hover over curve to inspect threshold trade-offs`}
          </span>
          <span className="font-semibold text-[#0F172A]">ROC-AUC: {rocAuc.toFixed(3)}</span>
        </div>
      </div>

      {/* Precision-Recall Curve Card */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
          <div>
            <h4 className="text-base font-semibold text-[#0F172A]">
              Precision-Recall Curve
            </h4>
            <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
              Class 1 probability thresholds across held-out test set
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
            <span className="inline-flex items-center gap-1.5 text-[#0F172A]">
              <span className="inline-block h-0.5 w-3.5 bg-[#DC2626]" />
              ANN Curve
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-500">
              <span className="inline-block h-0.5 w-3.5 border-t-2 border-dashed border-slate-400" />
              Prevalence ({prevalence.toFixed(3)})
            </span>
          </div>
        </div>

        <div className="relative mt-4">
          <svg
            viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
            className="h-auto w-full select-none"
            role="img"
            aria-label={`Precision-Recall curve with operating precision ${precision.toFixed(3)} and recall ${recall.toFixed(3)}`}
            onMouseMove={(e) => handleChartMouseMove(e, 'pr')}
            onMouseLeave={() => setPrHoverIdx(null)}
          >
            {/* Gridlines & Ticks */}
            {TICKS.map((t) => {
              const x = toSvgX(t);
              const y = toSvgY(t);
              return (
                <g key={t}>
                  <line
                    x1={MARGIN.left}
                    y1={y}
                    x2={MARGIN.left + PLOT_W}
                    y2={y}
                    stroke={t === 0 ? '#CBD5E1' : '#F1F5F9'}
                    strokeWidth="1"
                  />
                  <line
                    x1={x}
                    y1={MARGIN.top}
                    x2={x}
                    y2={MARGIN.top + PLOT_H}
                    stroke={t === 0 ? '#CBD5E1' : '#F1F5F9'}
                    strokeWidth="1"
                  />
                  <text
                    x={MARGIN.left - 10}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-slate-500 font-mono text-[11px] tabular-nums"
                  >
                    {t.toFixed(1)}
                  </text>
                  <text
                    x={x}
                    y={MARGIN.top + PLOT_H + 18}
                    textAnchor="middle"
                    className="fill-slate-500 font-mono text-[11px] tabular-nums"
                  >
                    {t.toFixed(1)}
                  </text>
                </g>
              );
            })}

            {/* Axes */}
            <line
              x1={MARGIN.left}
              y1={MARGIN.top}
              x2={MARGIN.left}
              y2={MARGIN.top + PLOT_H}
              stroke="#94A3B8"
              strokeWidth="1.25"
            />
            <line
              x1={MARGIN.left}
              y1={MARGIN.top + PLOT_H}
              x2={MARGIN.left + PLOT_W}
              y2={MARGIN.top + PLOT_H}
              stroke="#94A3B8"
              strokeWidth="1.25"
            />

            {/* Axis Labels */}
            <text
              x={MARGIN.left + PLOT_W / 2}
              y={CHART_HEIGHT - 10}
              textAnchor="middle"
              className="fill-[#0F172A] text-[12px] font-medium"
            >
              Recall
            </text>
            <text
              x={16}
              y={MARGIN.top + PLOT_H / 2}
              textAnchor="middle"
              transform={`rotate(-90 16 ${MARGIN.top + PLOT_H / 2})`}
              className="fill-[#0F172A] text-[12px] font-medium"
            >
              Precision
            </text>

            {/* Positive Class Prevalence Baseline */}
            <line
              x1={toSvgX(0)}
              y1={toSvgY(prevalence)}
              x2={toSvgX(1)}
              y2={toSvgY(prevalence)}
              stroke="#94A3B8"
              strokeWidth="1.5"
              strokeDasharray="5 5"
            />

            {/* Shaded Area Under PR */}
            {prAreaPath && <path d={prAreaPath} fill="rgba(15, 23, 42, 0.05)" />}

            {/* Actual PR Curve */}
            {prPath && (
              <path
                d={prPath}
                fill="none"
                stroke="#DC2626"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            )}

            {/* Interactive Hover Crosshair & Tooltip */}
            {activePr && (
              <g>
                <line
                  x1={toSvgX(activePr.recall)}
                  y1={MARGIN.top}
                  x2={toSvgX(activePr.recall)}
                  y2={MARGIN.top + PLOT_H}
                  stroke="#0F172A"
                  strokeOpacity="0.25"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <line
                  x1={MARGIN.left}
                  y1={toSvgY(activePr.precision)}
                  x2={MARGIN.left + PLOT_W}
                  y2={toSvgY(activePr.precision)}
                  stroke="#0F172A"
                  strokeOpacity="0.25"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <circle
                  cx={toSvgX(activePr.recall)}
                  cy={toSvgY(activePr.precision)}
                  r="5"
                  fill="#DC2626"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
                {(() => {
                  const cx = toSvgX(activePr.recall);
                  const cy = toSvgY(activePr.precision);
                  const boxW = 160;
                  const boxH = 58;
                  const boxX = cx + boxW + 14 > MARGIN.left + PLOT_W ? cx - boxW - 10 : cx + 10;
                  const boxY = cy - boxH - 10 < MARGIN.top ? cy + 10 : cy - boxH - 10;
                  return (
                    <g>
                      <rect
                        x={boxX}
                        y={boxY}
                        width={boxW}
                        height={boxH}
                        rx="6"
                        fill="#0F172A"
                      />
                      <text
                        x={boxX + 10}
                        y={boxY + 18}
                        className="fill-white font-mono text-[11px] tabular-nums"
                      >
                        Precision: {activePr.precision.toFixed(3)}
                      </text>
                      <text
                        x={boxX + 10}
                        y={boxY + 34}
                        className="fill-slate-200 font-mono text-[11px] tabular-nums"
                      >
                        Recall: {activePr.recall.toFixed(3)}
                      </text>
                      <text
                        x={boxX + 10}
                        y={boxY + 50}
                        className="fill-slate-300 font-mono text-[10px] tabular-nums"
                      >
                        Threshold: {activePr.threshold.toFixed(3)}
                      </text>
                    </g>
                  );
                })()}
              </g>
            )}
          </svg>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600 font-mono tabular-nums">
          <span>
            {activePr
              ? `Hovered point — Precision: ${activePr.precision.toFixed(3)} · Recall: ${activePr.recall.toFixed(3)} · Threshold: ${activePr.threshold.toFixed(3)}`
              : `Hover over curve to inspect precision-recall thresholds`}
          </span>
          <span className="font-semibold text-[#0F172A]">
            @0.50: P {precision.toFixed(3)} · R {recall.toFixed(3)}
          </span>
        </div>
      </div>
    </div>
  );
}
