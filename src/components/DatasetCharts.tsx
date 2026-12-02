export interface DatasetTargetDistribution {
  class0Count: number;
  class1Count: number;
  class0Pct: number;
  class1Pct: number;
}

export interface DatasetDistributionBucket {
  label: string;
  total: number;
  class0: number;
  class1: number;
}

export interface DatasetCategoryStat {
  feature: string;
  label: string;
  categories: Array<{
    code: number;
    label: string;
    count: number;
    percentage: number;
    cardioPositiveCount: number;
    cardioPositiveRate: number;
  }>;
}

interface DatasetChartsProps {
  cleanedRows: number;
  targetDistribution: DatasetTargetDistribution;
  genderStat?: DatasetCategoryStat;
  ageGroups: DatasetDistributionBucket[];
  cholesterolBuckets: DatasetDistributionBucket[];
}

// Reusable SVG bar chart for grouped/stacked Class 0 vs Class 1 counts (used for Age & Cholesterol).
function ClassBreakdownBarChart({
  title,
  subtitle,
  buckets,
  cleanedRows,
}: {
  title: string;
  subtitle: string;
  buckets: DatasetDistributionBucket[];
  cleanedRows: number;
}) {
  const maxTotal = Math.max(1, ...buckets.map((b) => b.total));

  const chartWidth = 480;
  const chartHeight = 250;
  const margin = { top: 20, right: 16, bottom: 44, left: 54 };
  const plotWidth = chartWidth - margin.left - margin.right;
  const plotHeight = chartHeight - margin.top - margin.bottom;

  const yTicks = [0, 0.25, 0.5, 0.75, 1];
  const slotWidth = plotWidth / Math.max(1, buckets.length);
  const barWidth = Math.min(64, slotWidth * 0.55);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
        <div>
          <h3 className="text-base font-semibold text-[#0F172A]">{title}</h3>
          <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-xs bg-[#059669]" />
            No Disease (0)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-xs bg-[#DC2626]" />
            Disease (1)
          </span>
        </div>
      </div>

      <div className="mt-4">
        <svg
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          className="h-auto w-full select-none"
          role="img"
          aria-label={title}
        >
          {/* Horizontal gridlines and Y-axis record counts */}
          {yTicks.map((ratio) => {
            const y = margin.top + (1 - ratio) * plotHeight;
            const value = Math.round(maxTotal * ratio);
            return (
              <g key={ratio}>
                <line
                  x1={margin.left}
                  y1={y}
                  x2={margin.left + plotWidth}
                  y2={y}
                  stroke={ratio === 0 ? '#94A3B8' : '#F1F5F9'}
                  strokeWidth={ratio === 0 ? '1.25' : '1'}
                />
                <text
                  x={margin.left - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-500 font-mono text-[10px] tabular-nums"
                >
                  {value.toLocaleString()}
                </text>
              </g>
            );
          })}

          {/* Y-axis line */}
          <line
            x1={margin.left}
            y1={margin.top}
            x2={margin.left}
            y2={margin.top + plotHeight}
            stroke="#94A3B8"
            strokeWidth="1.25"
          />

          {/* Stacked bars: bottom = Class 0 (emerald), top = Class 1 (red) */}
          {buckets.map((bucket, idx) => {
            const centerX = margin.left + slotWidth * idx + slotWidth / 2;
            const x = centerX - barWidth / 2;

            const class0Height = (bucket.class0 / maxTotal) * plotHeight;
            const class1Height = (bucket.class1 / maxTotal) * plotHeight;

            const class0Y = margin.top + plotHeight - class0Height;
            const class1Y = class0Y - class1Height;

            return (
              <g key={bucket.label}>
                <rect
                  x={x}
                  y={class0Y}
                  width={barWidth}
                  height={Math.max(0, class0Height)}
                  fill="#059669"
                />
                <rect
                  x={x}
                  y={class1Y}
                  width={barWidth}
                  height={Math.max(0, class1Height)}
                  fill="#DC2626"
                  rx="2"
                />
                <text
                  x={centerX}
                  y={Math.max(margin.top + 10, class1Y - 6)}
                  textAnchor="middle"
                  className="fill-[#0F172A] font-mono text-[10px] font-semibold tabular-nums"
                >
                  {bucket.total.toLocaleString()}
                </text>
                <text
                  x={centerX}
                  y={margin.top + plotHeight + 18}
                  textAnchor="middle"
                  className="fill-slate-600 text-[11px]"
                >
                  {bucket.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Exact counts and percentages below the chart */}
      <div className="mt-3 grid grid-cols-1 gap-2 border-t border-slate-100 pt-3 text-xs sm:grid-cols-2">
        {buckets.map((bucket) => {
          const sharePct = cleanedRows > 0 ? (bucket.total / cleanedRows) * 100 : 0;
          return (
            <div key={bucket.label} className="flex items-center justify-between gap-2 text-slate-600">
              <span className="font-medium text-[#0F172A]">{bucket.label}</span>
              <span className="font-mono tabular-nums">
                {bucket.total.toLocaleString()} ({sharePct.toFixed(1)}%)
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function DatasetCharts({
  cleanedRows,
  targetDistribution,
  genderStat,
  ageGroups,
  cholesterolBuckets,
}: DatasetChartsProps) {
  const genderCategories = genderStat?.categories ?? [];

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      {/* Chart 1: Cardiovascular Disease Distribution (0 and 1) */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h3 className="text-base font-semibold text-[#0F172A]">
          Cardiovascular Disease Distribution (cardio)
        </h3>
        <p className="mt-0.5 text-xs text-slate-500">
          Target class balance across {cleanedRows.toLocaleString()} cleaned records
        </p>

        <div className="mt-6 space-y-5">
          <div>
            <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
              <span className="font-medium text-[#065F46]">
                Class 0 — No Cardiovascular Disease
              </span>
              <span className="font-mono text-xs font-semibold tabular-nums text-[#0F172A]">
                {targetDistribution.class0Count.toLocaleString()} ({targetDistribution.class0Pct.toFixed(1)}%)
              </span>
            </div>
            <div className="h-5 w-full overflow-hidden rounded-md bg-slate-100">
              <div
                className="h-full rounded-md bg-[#059669]"
                style={{ width: `${targetDistribution.class0Pct.toFixed(2)}%` }}
              />
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
              <span className="font-medium text-[#991B1B]">
                Class 1 — Cardiovascular Disease Present
              </span>
              <span className="font-mono text-xs font-semibold tabular-nums text-[#0F172A]">
                {targetDistribution.class1Count.toLocaleString()} ({targetDistribution.class1Pct.toFixed(1)}%)
              </span>
            </div>
            <div className="h-5 w-full overflow-hidden rounded-md bg-slate-100">
              <div
                className="h-full rounded-md bg-[#DC2626]"
                style={{ width: `${targetDistribution.class1Pct.toFixed(2)}%` }}
              />
            </div>
          </div>
        </div>

        <p className="mt-6 border-t border-slate-100 pt-3 text-xs text-slate-600">
          Both classes represent roughly half of the dataset, which helps the ANN learn without heavy class imbalance.
        </p>
      </div>

      {/* Chart 2: Gender Distribution */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <h3 className="text-base font-semibold text-[#0F172A]">
          Gender Distribution
        </h3>
        <p className="mt-0.5 text-xs text-slate-500">
          Dataset encoding: 1 = Female, 2 = Male (with positive disease rate inside each group)
        </p>

        <div className="mt-6 space-y-5">
          {genderCategories.map((cat) => {
            const barColor = cat.code === 1 ? 'bg-slate-700' : 'bg-[#0F172A]';
            return (
              <div key={cat.code}>
                <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2 text-sm">
                  <span className="font-medium text-[#0F172A]">
                    {cat.label} (code {cat.code})
                  </span>
                  <span className="font-mono text-xs font-semibold tabular-nums text-[#0F172A]">
                    {cat.count.toLocaleString()} ({cat.percentage.toFixed(1)}%)
                  </span>
                </div>
                <div className="h-5 w-full overflow-hidden rounded-md bg-slate-100">
                  <div
                    className={`h-full rounded-md ${barColor}`}
                    style={{ width: `${cat.percentage.toFixed(2)}%` }}
                  />
                </div>
                <p className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums">
                  Cardio = 1 in group: {cat.cardioPositiveCount.toLocaleString()} ({cat.cardioPositiveRate.toFixed(1)}%)
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Chart 3: Age Distribution */}
      <ClassBreakdownBarChart
        title="Age Distribution"
        subtitle="Age converted from days to years (18–100 yrs) grouped into 4 age brackets"
        buckets={ageGroups}
        cleanedRows={cleanedRows}
      />

      {/* Chart 4: Cholesterol Level Distribution */}
      <ClassBreakdownBarChart
        title="Cholesterol Level Distribution"
        subtitle="Categories: 1 = Normal, 2 = Above normal, 3 = Well above normal"
        buckets={cholesterolBuckets}
        cleanedRows={cleanedRows}
      />
    </div>
  );
}
