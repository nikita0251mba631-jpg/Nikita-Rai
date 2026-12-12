import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { Search, AlertTriangle, CheckCircle2, Info, ChevronDown, ChevronRight } from 'lucide-react';
import type { ColumnProfile, DatasetProfile, InferredColumnType } from '../types';
import { formatBytes, formatTypeLabel } from '../utils/datasetProfiler';

interface DataProfileViewProps {
  profile: DatasetProfile;
  theme: 'light' | 'dark';
}

const PIE_COLORS = ['#4f46e5', '#0d9488', '#0284c7', '#d97706', '#64748b', '#7c3aed', '#059669'];

function correlationColor(r: number, isDark: boolean): string {
  const abs = Math.min(1, Math.abs(r));
  if (abs < 0.05) {
    return isDark ? 'rgba(30, 41, 59, 0.7)' : 'rgba(248, 250, 252, 1)';
  }
  if (r >= 0) {
    // Teal for positive correlation
    const alpha = 0.14 + abs * 0.65;
    return `rgba(13, 148, 136, ${alpha.toFixed(2)})`;
  }
  // Indigo/rose shift for negative correlation
  const alpha = 0.14 + abs * 0.65;
  return `rgba(79, 70, 229, ${alpha.toFixed(2)})`;
}

export const DataProfileView: React.FC<DataProfileViewProps> = ({ profile, theme }) => {
  const isDark = theme === 'dark';
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | InferredColumnType>('all');
  const [expandedCol, setExpandedCol] = useState<string | null>(null);

  const numericColumns = useMemo(
    () => profile.columns.filter((c) => c.numeric && c.numeric.histogram.length > 0),
    [profile.columns]
  );

  const [selectedHistCol, setSelectedHistCol] = useState<string>(
    () => numericColumns[0]?.name ?? ''
  );

  const activeHistCol = useMemo(() => {
    return numericColumns.find((c) => c.name === selectedHistCol) ?? numericColumns[0] ?? null;
  }, [numericColumns, selectedHistCol]);

  const missingChartData = useMemo(() => {
    const withMissing = profile.columns
      .filter((c) => c.missingCount > 0)
      .sort((a, b) => b.missingPct - a.missingPct);
    const source = withMissing.length > 0 ? withMissing : profile.columns.slice(0, 8);
    return source.slice(0, 12).map((c) => ({
      name: c.name.length > 16 ? `${c.name.slice(0, 15)}…` : c.name,
      fullName: c.name,
      missingPct: c.missingPct,
      missingCount: c.missingCount,
    }));
  }, [profile.columns]);

  const typeDistributionData = useMemo(() => {
    const counts = new Map<InferredColumnType, number>();
    for (const col of profile.columns) {
      counts.set(col.inferredType, (counts.get(col.inferredType) ?? 0) + 1);
    }
    return Array.from(counts.entries()).map(([type, count]) => ({
      name: formatTypeLabel(type),
      value: count,
    }));
  }, [profile.columns]);

  const filteredColumns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return profile.columns.filter((c) => {
      const matchesType = typeFilter === 'all' || c.inferredType === typeFilter;
      const matchesQuery = !q || c.name.toLowerCase().includes(q);
      return matchesType && matchesQuery;
    });
  }, [profile.columns, searchQuery, typeFilter]);

  const { quality } = profile;
  const scoreTone =
    quality.dataQualityScore >= 85
      ? { label: 'Healthy', color: 'text-emerald-700 dark:text-emerald-400', bar: 'bg-emerald-600' }
      : quality.dataQualityScore >= 65
      ? { label: 'Moderate', color: 'text-amber-700 dark:text-amber-400', bar: 'bg-amber-500' }
      : { label: 'Needs Cleaning', color: 'text-red-700 dark:text-red-400', bar: 'bg-red-600' };

  const axisColor = isDark ? '#94a3b8' : '#64748b';
  const gridColor = isDark ? '#1e293b' : '#e2e8f0';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0f172a' : '#ffffff',
    borderColor: isDark ? '#334155' : '#cbd5e1',
    color: isDark ? '#f8fafc' : '#0f172a',
    borderRadius: '8px',
    fontSize: '12px',
  };

  return (
    <div className="space-y-8">
      {/* Top KPI & Data Quality Score Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-sm font-medium text-slate-600 dark:text-slate-400">
                Overall Data Quality Score
              </span>
              <span className={`text-sm font-semibold ${scoreTone.color}`}>
                {scoreTone.label}
              </span>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="font-display text-4xl font-bold text-slate-900 dark:text-white tabular-nums">
                {quality.dataQualityScore}
              </span>
              <span className="text-sm text-slate-500 dark:text-slate-400 tabular-nums">/ 100</span>
            </div>
            <div className="mt-3 h-2 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div
                className={`h-full ${scoreTone.bar} transition-all duration-300`}
                style={{ width: `${quality.dataQualityScore}%` }}
              />
            </div>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {quality.scoreExplanation}
          </p>
        </div>

        <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Rows</span>
            <span className="font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-2">
              {quality.totalRows.toLocaleString()}
            </span>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Total Columns</span>
            <span className="font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-2">
              {quality.totalColumns}
            </span>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Memory Est.</span>
            <span className="font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-2">
              {formatBytes(quality.estimatedMemoryBytes)}
            </span>
          </div>
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">Duplicate Rows</span>
            <span
              className={`font-display text-2xl font-bold tabular-nums mt-2 ${
                quality.duplicateRowCount > 0
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              {quality.duplicateRowCount.toLocaleString()}
            </span>
          </div>
        </div>
      </div>

      {/* Dataset-Level Quality Checks */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-4">
          Automated Dataset Quality Diagnostics
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-5 text-sm">
          <QualityCheckRow
            label="Constant Columns"
            items={quality.constantColumns}
            emptyText="None detected"
          />
          <QualityCheckRow
            label="High-Missing Columns (>30%)"
            items={quality.highMissingColumns.map((c) => `${c.column} (${c.missingPct}%)`)}
            emptyText="None above 30%"
          />
          <QualityCheckRow
            label="Suspected ID Columns"
            items={quality.suspectedIdColumns}
            emptyText="None detected"
          />
          <QualityCheckRow
            label="High-Cardinality Columns"
            items={quality.highCardinalityColumns.map((c) => `${c.column} (${c.uniqueCount} unique)`)}
            emptyText="None detected"
          />
          <QualityCheckRow
            label="Mixed-Type Columns"
            items={quality.mixedTypeColumns.map(
              (c) => `${c.column} (${c.detectedKinds.join('/')})`
            )}
            emptyText="All columns type-consistent"
          />
          <QualityCheckRow
            label="Inconsistent Category Casing"
            items={quality.inconsistentCategoryColumns.map(
              (c) => `${c.column}: ${c.examples[0]?.join(' vs ')}`
            )}
            emptyText="Consistent category formatting"
          />
          <QualityCheckRow
            label="Highly Skewed Numeric (|skew| > 1)"
            items={quality.highlySkewedColumns.map(
              (c) => `${c.column} (${c.skewness})`
            )}
            emptyText="No extreme skew"
          />
          <QualityCheckRow
            label="Possible Class Imbalance"
            items={quality.possibleClassImbalances.map(
              (c) => `${c.column}: "${c.majorityClass}" ${c.majorityPct}% vs "${c.minorityClass}" ${c.minorityPct}%`
            )}
            emptyText="Balanced or non-categorical"
          />
          <QualityCheckRow
            label="Strongest Correlations (|r| >= 0.35)"
            items={quality.strongestCorrelations.slice(0, 4).map(
              (p) => `${p.colA} ↔ ${p.colB} (r = ${p.pearsonR})`
            )}
            emptyText="No strong linear pairs"
          />
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Missing Values Bar Chart */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Missing Values by Column (%)
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {profile.columns.filter((c) => c.missingCount > 0).length} affected columns
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={missingChartData} margin={{ top: 8, right: 12, left: -12, bottom: 24 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: axisColor, fontSize: 11 }}
                  angle={-25}
                  textAnchor="end"
                  interval={0}
                />
                <YAxis
                  tick={{ fill: axisColor, fontSize: 11 }}
                  domain={[0, (max: number) => Math.max(10, Math.ceil(max))]}
                  unit="%"
                />
                <RechartsTooltip
                  contentStyle={tooltipStyle}
                  formatter={(value: unknown, _name: unknown, props: { payload?: { fullName?: string; missingCount?: number } }) => [
                    `${Number(value).toFixed(2)}% (${props?.payload?.missingCount ?? 0} rows)`,
                    props?.payload?.fullName ?? 'Missing',
                  ]}
                />
                <Bar dataKey="missingPct" fill="#4f46e5" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 2. Data Type Distribution Pie */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Inferred Data Type Distribution
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {profile.columns.length} columns
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={typeDistributionData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="48%"
                  innerRadius={52}
                  outerRadius={84}
                  paddingAngle={3}
                >
                  {typeDistributionData.map((entry, idx) => (
                    <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <RechartsTooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 3. Selectable Numeric Column Histogram */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Numeric Distribution Histogram
            </h3>
            {numericColumns.length > 0 && (
              <select
                aria-label="Select numeric column for histogram"
                value={activeHistCol?.name ?? ''}
                onChange={(e) => setSelectedHistCol(e.target.value)}
                className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                {numericColumns.map((col) => (
                  <option key={col.name} value={col.name}>
                    {col.name}
                  </option>
                ))}
              </select>
            )}
          </div>
          {activeHistCol?.numeric ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={activeHistCol.numeric.histogram}
                  margin={{ top: 8, right: 12, left: -12, bottom: 24 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                  <XAxis
                    dataKey="bin"
                    tick={{ fill: axisColor, fontSize: 10 }}
                    angle={-25}
                    textAnchor="end"
                    interval={0}
                  />
                  <YAxis tick={{ fill: axisColor, fontSize: 11 }} allowDecimals={false} />
                  <RechartsTooltip
                    contentStyle={tooltipStyle}
                    formatter={(value: unknown) => [`${value} rows`, 'Frequency']}
                  />
                  <Bar dataKey="count" fill="#0d9488" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
              No numeric columns available for histogram visualization.
            </div>
          )}
        </div>

        {/* 4. Correlation Heatmap */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Numeric Correlation Matrix (Pearson r)
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Teal (+) · Indigo (-)
            </span>
          </div>
          {quality.correlationColumns.length >= 2 ? (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs tabular-nums">
                <thead>
                  <tr>
                    <th className="p-1.5 text-left font-medium text-slate-500 dark:text-slate-400" />
                    {quality.correlationColumns.map((col) => (
                      <th
                        key={col}
                        title={col}
                        className="p-1.5 text-center font-medium text-slate-700 dark:text-slate-300 max-w-[80px] truncate"
                      >
                        {col.length > 9 ? `${col.slice(0, 8)}…` : col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {quality.correlationColumns.map((rowCol, i) => (
                    <tr key={rowCol}>
                      <td
                        title={rowCol}
                        className="p-1.5 font-medium text-slate-700 dark:text-slate-300 max-w-[100px] truncate"
                      >
                        {rowCol.length > 12 ? `${rowCol.slice(0, 11)}…` : rowCol}
                      </td>
                      {quality.correlationColumns.map((colCol, j) => {
                        const r = quality.correlationMatrix[i]?.[j] ?? 0;
                        return (
                          <td
                            key={colCol}
                            title={`${rowCol} vs ${colCol}: r = ${r.toFixed(3)}`}
                            style={{ backgroundColor: correlationColor(r, isDark) }}
                            className="p-2 text-center font-mono text-slate-900 dark:text-white border border-white/60 dark:border-slate-950/60"
                          >
                            {r.toFixed(2)}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
              At least 2 numeric columns are required to compute a correlation matrix.
            </div>
          )}
        </div>
      </div>

      {/* Column-by-Column Profile Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Column-Level Statistical Profile
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Click any row to inspect quartiles, skewness, outliers, top frequencies, or date ranges.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter columns..."
                aria-label="Filter columns by name"
                className="pl-9 pr-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <select
              aria-label="Filter columns by inferred data type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | InferredColumnType)}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="all">All Types ({profile.columns.length})</option>
              <option value="numeric_integer">Integer</option>
              <option value="numeric_float">Float</option>
              <option value="categorical">Categorical</option>
              <option value="boolean">Boolean</option>
              <option value="datetime">Datetime</option>
              <option value="text">Free Text</option>
              <option value="id_like">ID-like</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-xs text-slate-600 dark:text-slate-300">
                <th className="py-3 px-4 w-8" />
                <th className="py-3 px-4 font-semibold">Column</th>
                <th className="py-3 px-4 font-semibold">Inferred Type</th>
                <th className="py-3 px-4 font-semibold text-right">Non-Null</th>
                <th className="py-3 px-4 font-semibold text-right">Missing</th>
                <th className="py-3 px-4 font-semibold text-right">Unique</th>
                <th className="py-3 px-4 font-semibold">Key Summary</th>
                <th className="py-3 px-4 font-semibold">Sample Values</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredColumns.map((col) => {
                const isExpanded = expandedCol === col.name;
                return (
                  <React.Fragment key={col.name}>
                    <tr
                      onClick={() => setExpandedCol(isExpanded ? null : col.name)}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4 text-slate-400">
                        {isExpanded ? (
                          <ChevronDown className="w-4 h-4" />
                        ) : (
                          <ChevronRight className="w-4 h-4" />
                        )}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                        {col.name}
                      </td>
                      <td className="py-3 px-4 text-xs font-medium text-indigo-700 dark:text-indigo-400 whitespace-nowrap">
                        {formatTypeLabel(col.inferredType)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                        {col.nonNullCount.toLocaleString()}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono text-xs tabular-nums ${
                          col.missingPct > 30
                            ? 'text-red-600 dark:text-red-400 font-semibold'
                            : col.missingCount > 0
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {col.missingCount} ({col.missingPct}%)
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300">
                        {col.uniqueCount.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap tabular-nums">
                        {renderColumnInlineSummary(col)}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400 max-w-[240px] truncate">
                        {col.sampleValues.join(' · ') || '—'}
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr className="bg-slate-50/70 dark:bg-slate-950/60">
                        <td colSpan={8} className="px-6 py-4">
                          <ColumnExpandedDetails column={col} />
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
              {filteredColumns.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    No columns match your filter criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

function renderColumnInlineSummary(col: ColumnProfile): string {
  if (col.numeric) {
    return `mean ${col.numeric.mean.toFixed(2)} · med ${col.numeric.median.toFixed(2)} · outliers ${col.numeric.outlierCount}`;
  }
  if (col.categorical) {
    const top = col.categorical.topValues[0];
    return top
      ? `${col.categorical.cardinalityLevel} card. · top "${top.value}" (${top.percentage}%)`
      : `${col.categorical.cardinalityLevel} cardinality`;
  }
  if (col.datetime) {
    return `${col.datetime.earliest} → ${col.datetime.latest} (${col.datetime.rangeDays}d)`;
  }
  return 'Free-form or unique identifier';
}

const ColumnExpandedDetails: React.FC<{ column: ColumnProfile }> = ({ column }) => {
  if (column.numeric) {
    const n = column.numeric;
    return (
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 text-xs">
        <div>
          <span className="text-slate-500 dark:text-slate-400 block">Min / Max</span>
          <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
            {n.min} / {n.max}
          </span>
        </div>
        <div>
          <span className="text-slate-500 dark:text-slate-400 block">Mean / Median</span>
          <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
            {n.mean} / {n.median}
          </span>
        </div>
        <div>
          <span className="text-slate-500 dark:text-slate-400 block">Std Dev / IQR</span>
          <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
            {n.stdDev} / {n.iqr}
          </span>
        </div>
        <div>
          <span className="text-slate-500 dark:text-slate-400 block">Q1 / Q3</span>
          <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
            {n.q1} / {n.q3}
          </span>
        </div>
        <div>
          <span className="text-slate-500 dark:text-slate-400 block">Skewness / IQR Outliers</span>
          <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
            {n.skewness} / {n.outlierCount}
          </span>
        </div>
      </div>
    );
  }

  if (column.categorical) {
    return (
      <div className="space-y-2 text-xs">
        <div className="text-slate-500 dark:text-slate-400">
          Cardinality: <span className="font-medium text-slate-900 dark:text-white">{column.categorical.cardinalityLevel}</span> · Top 5 values:
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
          {column.categorical.topValues.map((tv) => (
            <div
              key={tv.value}
              className="py-1.5 px-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
            >
              <div className="font-medium text-slate-900 dark:text-white truncate" title={tv.value}>
                {tv.value}
              </div>
              <div className="font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
                {tv.count} ({tv.percentage}%)
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (column.datetime) {
    return (
      <div className="flex flex-wrap gap-6 text-xs">
        <div>
          <span className="text-slate-500 dark:text-slate-400 block">Earliest Date</span>
          <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
            {column.datetime.earliest}
          </span>
        </div>
        <div>
          <span className="text-slate-500 dark:text-slate-400 block">Latest Date</span>
          <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
            {column.datetime.latest}
          </span>
        </div>
        <div>
          <span className="text-slate-500 dark:text-slate-400 block">Span</span>
          <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-white">
            {column.datetime.rangeDays} days
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="text-xs text-slate-600 dark:text-slate-400">
      Sample values: {column.sampleValues.join(' · ') || 'None'}
    </div>
  );
};

const QualityCheckRow: React.FC<{
  label: string;
  items: string[];
  emptyText: string;
}> = ({ label, items, emptyText }) => {
  const hasItems = items.length > 0;
  return (
    <div className="border-t border-slate-100 dark:border-slate-800 pt-3">
      <div className="flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200">
        {hasItems ? (
          <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
        ) : (
          <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
        )}
        <span>{label}</span>
      </div>
      {hasItems ? (
        <ul className="mt-1.5 space-y-1 text-xs text-slate-600 dark:text-slate-400">
          {items.map((item, i) => (
            <li key={i} className="flex items-start gap-1.5">
              <Info className="w-3 h-3 text-slate-400 mt-0.5 shrink-0" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-500">{emptyText}</p>
      )}
    </div>
  );
};
