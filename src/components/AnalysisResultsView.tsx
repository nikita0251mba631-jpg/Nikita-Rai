import React, { useState } from 'react';
import {
  Award,
  Check,
  Copy,
  Download,
  RefreshCw,
  Trash2,
  FolderOpen,
  ChevronDown,
  ChevronUp,
  Clock,
} from 'lucide-react';
import type {
  AdvisorReport,
  ChatMessage,
  DatasetProfile,
  GeminiModelId,
  HistoryEntry,
} from '../types';
import { DataProfileView } from './DataProfileView';
import { AdvisorChat } from './AdvisorChat';
import {
  buildMarkdownReport,
  downloadJsonReport,
  downloadMarkdownReport,
  downloadPdfReport,
} from '../utils/reportExport';

export type DashboardTabId =
  | 'overview'
  | 'profile'
  | 'quality'
  | 'objectives'
  | 'statistics'
  | 'business'
  | 'history';

interface AnalysisResultsViewProps {
  activeTab: DashboardTabId;
  onTabChange: (tab: DashboardTabId) => void;
  profile: DatasetProfile | null;
  report: AdvisorReport | null;
  model: GeminiModelId;
  businessContext: string;
  theme: 'light' | 'dark';
  isAnalyzing: boolean;
  onRerunAnalysis: () => void;
  chatMessages: ChatMessage[];
  onChatMessagesChange: (messages: ChatMessage[]) => void;
  history: HistoryEntry[];
  onReopenHistory: (entry: HistoryEntry) => void;
  onDeleteHistory: (id: string) => void;
  isLoggedIn: boolean;
  onRequestLogin: () => void;
}

const TABS: Array<{ id: DashboardTabId; label: string; requiresReport?: boolean; requiresProfile?: boolean }> = [
  { id: 'overview', label: 'Overview', requiresReport: true },
  { id: 'profile', label: 'Data Profile', requiresProfile: true },
  { id: 'quality', label: 'Data Quality & Preprocessing', requiresReport: true },
  { id: 'objectives', label: 'Objectives & Algorithms', requiresReport: true },
  { id: 'statistics', label: 'Statistical Techniques', requiresReport: true },
  { id: 'business', label: 'Business Impact & Limitations', requiresReport: true },
  { id: 'history', label: 'History' },
];

export const AnalysisResultsView: React.FC<AnalysisResultsViewProps> = ({
  activeTab,
  onTabChange,
  profile,
  report,
  model,
  businessContext,
  theme,
  isAnalyzing,
  onRerunAnalysis,
  chatMessages,
  onChatMessagesChange,
  history,
  onReopenHistory,
  onDeleteHistory,
  isLoggedIn,
  onRequestLogin,
}) => {
  const [selectedObjectiveIdx, setSelectedObjectiveIdx] = useState(0);
  const [expandedAlgKey, setExpandedAlgKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const safeObjectiveIdx =
    report && report.analyticalObjectives.length > 0
      ? Math.min(selectedObjectiveIdx, report.analyticalObjectives.length - 1)
      : 0;

  const activeObjective =
    report && report.analyticalObjectives.length > 0
      ? report.analyticalObjectives[safeObjectiveIdx]
      : null;

  const handleCopyReport = async () => {
    if (!profile || !report) return;
    const md = buildMarkdownReport(profile, report, model, businessContext);
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback textarea copy
      const el = document.createElement('textarea');
      el.value = md;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="space-y-6">
      {/* Tab Navigation & Export Actions */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-3">
        <nav
          aria-label="Analysis dashboard sections"
          className="flex items-center gap-1 overflow-x-auto pb-1 xl:pb-0"
        >
          {TABS.map((tab) => {
            const disabled =
              (tab.requiresReport && !report) || (tab.requiresProfile && !profile);
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                disabled={disabled}
                onClick={() => onTabChange(tab.id)}
                className={`px-3.5 py-2 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-indigo-600 text-white'
                    : disabled
                    ? 'text-slate-400 dark:text-slate-600 cursor-not-allowed'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
                {tab.id === 'history' && history.length > 0 ? ` (${history.length})` : ''}
              </button>
            );
          })}
        </nav>

        {profile && report && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onRerunAnalysis}
              disabled={isAnalyzing}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isAnalyzing ? 'animate-spin' : ''}`} />
              <span>Re-run analysis</span>
            </button>
            <button
              type="button"
              onClick={handleCopyReport}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-teal-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy report'}</span>
            </button>
            <button
              type="button"
              onClick={() => downloadPdfReport(profile, report, model, businessContext)}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>PDF</span>
            </button>
            <button
              type="button"
              onClick={() => downloadMarkdownReport(profile, report, model, businessContext)}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Markdown</span>
            </button>
            <button
              type="button"
              onClick={() => downloadJsonReport(profile, report, model, businessContext)}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>JSON</span>
            </button>
          </div>
        )}
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && report && profile && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
                  {report.datasetOverview.likelyDomain} · {report.datasetOverview.granularity}
                </p>
                <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white mt-1">
                  Executive Dataset Overview
                </h2>
              </div>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                Generated with {model}
              </span>
            </div>
            <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              {report.datasetOverview.summary}
            </p>

            {report.datasetOverview.keyObservations.length > 0 && (
              <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
                  Key Structural Observations
                </h3>
                <ul className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm text-slate-700 dark:text-slate-300">
                  {report.datasetOverview.keyObservations.map((obs, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span className="font-mono text-xs text-indigo-600 dark:text-indigo-400 mt-0.5 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      <span>{obs}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Quick summary of recommended objectives */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <div className="flex items-center justify-between gap-4 mb-4">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Identified Analytical Objectives ({report.analyticalObjectives.length})
              </h3>
              <button
                type="button"
                onClick={() => onTabChange('objectives')}
                className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap"
              >
                Inspect all algorithm rankings →
              </button>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {report.analyticalObjectives.map((obj, idx) => (
                <div
                  key={idx}
                  className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-medium text-indigo-700 dark:text-indigo-400">
                        {obj.problemType}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Target: {obj.targetVariable ?? 'None (Unsupervised)'}</span>
                    </div>
                    <p className="font-medium text-slate-900 dark:text-white text-sm">
                      {obj.objective}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedObjectiveIdx(idx);
                      onTabChange('objectives');
                    }}
                    className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 hover:border-indigo-400 transition-colors whitespace-nowrap shrink-0 self-start sm:self-center"
                  >
                    Best: {obj.bestAlgorithm.name}
                  </button>
                </div>
              ))}
            </div>
          </div>

          {report.nextSteps.length > 0 && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-3">
                Recommended Execution Roadmap
              </h3>
              <ol className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
                {report.nextSteps.map((step, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <span className="font-mono text-xs font-semibold text-teal-700 dark:text-teal-400 mt-0.5 tabular-nums">
                      {String(i + 1).padStart(2, '0')}.
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      )}

      {activeTab === 'profile' && profile && (
        <DataProfileView profile={profile} theme={theme} />
      )}

      {activeTab === 'quality' && report && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-3">
                Missing Value Assessment
              </h3>
              {report.dataQuality.missingValueIssues.length > 0 ? (
                <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300 list-disc pl-5">
                  {report.dataQuality.missingValueIssues.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  No critical missing-value anomalies flagged by the advisor.
                </p>
              )}
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-3">
                Structural & Distribution Issues
              </h3>
              {report.dataQuality.otherIssues.length > 0 ? (
                <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300 list-disc pl-5">
                  {report.dataQuality.otherIssues.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  No structural anomalies reported.
                </p>
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Recommended Preprocessing Pipeline
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-xs text-slate-600 dark:text-slate-300">
                    <th className="py-3 px-5 font-semibold w-12">#</th>
                    <th className="py-3 px-5 font-semibold">Step</th>
                    <th className="py-3 px-5 font-semibold">Columns</th>
                    <th className="py-3 px-5 font-semibold">Suggested Method</th>
                    <th className="py-3 px-5 font-semibold">Rationale</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {report.dataQuality.preprocessingSteps.map((step, i) => (
                    <tr key={i} className="align-top">
                      <td className="py-3.5 px-5 font-mono text-xs text-slate-500 tabular-nums">
                        {i + 1}
                      </td>
                      <td className="py-3.5 px-5 font-medium text-slate-900 dark:text-white">
                        {step.step}
                      </td>
                      <td className="py-3.5 px-5 font-mono text-xs text-indigo-700 dark:text-indigo-400">
                        {step.columns.join(', ') || 'All relevant'}
                      </td>
                      <td className="py-3.5 px-5 text-teal-700 dark:text-teal-400 font-medium">
                        {step.suggestedMethod}
                      </td>
                      <td className="py-3.5 px-5 text-slate-600 dark:text-slate-300">
                        {step.reason}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {report.featureEngineering.length > 0 && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-4">
                Feature Engineering Recommendations
              </h3>
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {report.featureEngineering.map((fe, idx) => (
                  <div key={idx} className="py-3.5 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <p className="font-semibold text-sm text-slate-900 dark:text-white">
                        {fe.idea}
                      </p>
                      <span className="font-mono text-xs text-indigo-600 dark:text-indigo-400">
                        {fe.columns.join(', ')}
                      </span>
                    </div>
                    <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">{fe.benefit}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'objectives' && report && activeObjective && (
        <div className="space-y-6">
          {/* Objective Switcher */}
          <div className="flex flex-wrap items-center gap-2">
            {report.analyticalObjectives.map((obj, idx) => {
              const isSelected = idx === safeObjectiveIdx;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => {
                    setSelectedObjectiveIdx(idx);
                    setExpandedAlgKey(null);
                  }}
                  className={`px-4 py-2 text-sm font-medium rounded-lg border transition-colors whitespace-nowrap ${
                    isSelected
                      ? 'bg-indigo-600 border-indigo-600 text-white'
                      : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-indigo-400'
                  }`}
                >
                  Objective {idx + 1}: {obj.problemType}
                </button>
              );
            })}
          </div>

          {/* Selected Objective Detail Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-semibold text-indigo-700 dark:text-indigo-400">
                  {activeObjective.problemType}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Target variable:{' '}
                  <strong className="font-mono text-slate-900 dark:text-white">
                    {activeObjective.targetVariable ?? 'None (Unsupervised)'}
                  </strong>
                </span>
              </div>
              <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                {activeObjective.objective}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {activeObjective.businessValue}
              </p>
            </div>

            {/* Best Algorithm Highlight */}
            <div className="rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/30 p-5">
              <div className="flex items-center gap-2 text-teal-800 dark:text-teal-300 text-xs font-semibold">
                <Award className="w-4 h-4 shrink-0" />
                <span>Recommended Best Algorithm</span>
              </div>
              <p className="font-display text-lg font-bold text-slate-900 dark:text-white mt-1.5">
                {activeObjective.bestAlgorithm.name}
              </p>
              <p className="text-sm text-slate-700 dark:text-slate-300 mt-1 leading-relaxed">
                {activeObjective.bestAlgorithm.justification}
              </p>
            </div>

            {/* Metadata strip */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-2 border-t border-slate-200 dark:border-slate-800 text-sm">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Input Variables ({activeObjective.inputVariables.length})
                </p>
                <p className="font-mono text-xs text-slate-800 dark:text-slate-200 leading-relaxed">
                  {activeObjective.inputVariables.join(', ') || 'All non-ID features'}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Evaluation Metrics
                </p>
                <p className="text-xs font-medium text-slate-800 dark:text-slate-200 leading-relaxed">
                  {activeObjective.evaluationMetrics.join(' · ')}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                  Validation Strategy
                </p>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {activeObjective.validationStrategy}
                </p>
              </div>
            </div>

            {/* Ranked Algorithm Table */}
            <div className="pt-2">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-3">
                Ranked Algorithm Comparison
              </h3>
              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-xs text-slate-600 dark:text-slate-300">
                      <th className="py-3 px-4 font-semibold w-14">Rank</th>
                      <th className="py-3 px-4 font-semibold">Algorithm</th>
                      <th className="py-3 px-4 font-semibold w-44">Suitability Score</th>
                      <th className="py-3 px-4 font-semibold">Complexity</th>
                      <th className="py-3 px-4 font-semibold">Why It Fits</th>
                      <th className="py-3 px-4 font-semibold w-24 text-right">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {activeObjective.algorithmRankings.map((alg) => {
                      const rowKey = `${safeObjectiveIdx}_${alg.rank}_${alg.algorithm}`;
                      const isExpanded = expandedAlgKey === rowKey;
                      const isTop =
                        alg.rank === 1 ||
                        alg.algorithm.toLowerCase() ===
                          activeObjective.bestAlgorithm.name.toLowerCase();

                      return (
                        <React.Fragment key={rowKey}>
                          <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                            <td className="py-3.5 px-4 font-mono text-xs font-bold tabular-nums text-slate-700 dark:text-slate-300">
                              #{alg.rank}
                            </td>
                            <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-white">
                              <div>{alg.algorithm}</div>
                              {isTop && (
                                <span className="text-xs font-medium text-teal-700 dark:text-teal-400">
                                  Top Pick
                                </span>
                              )}
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-2.5">
                                <div className="flex-1 h-2 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${
                                      alg.suitabilityScore >= 80
                                        ? 'bg-teal-600'
                                        : alg.suitabilityScore >= 60
                                        ? 'bg-indigo-600'
                                        : 'bg-slate-500'
                                    }`}
                                    style={{ width: `${alg.suitabilityScore}%` }}
                                  />
                                </div>
                                <span className="font-mono text-xs font-semibold tabular-nums text-slate-800 dark:text-slate-200 w-9 text-right">
                                  {alg.suitabilityScore}
                                </span>
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                              {alg.complexity}
                            </td>
                            <td className="py-3.5 px-4 text-xs text-slate-700 dark:text-slate-300 leading-relaxed max-w-md">
                              {alg.whyItFits}
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => setExpandedAlgKey(isExpanded ? null : rowKey)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap"
                              >
                                <span>{isExpanded ? 'Hide' : 'Inspect'}</span>
                                {isExpanded ? (
                                  <ChevronUp className="w-3.5 h-3.5" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </td>
                          </tr>
                          {isExpanded && (
                            <tr className="bg-slate-50/70 dark:bg-slate-950/60">
                              <td colSpan={6} className="px-6 py-4">
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs">
                                  <div>
                                    <p className="font-semibold text-slate-900 dark:text-white mb-1.5">
                                      Strengths
                                    </p>
                                    <ul className="space-y-1 text-slate-600 dark:text-slate-300 list-disc pl-4">
                                      {alg.strengths.map((s, idx) => (
                                        <li key={idx}>{s}</li>
                                      ))}
                                    </ul>
                                  </div>
                                  <div>
                                    <p className="font-semibold text-slate-900 dark:text-white mb-1.5">
                                      Weaknesses / Watchouts
                                    </p>
                                    <ul className="space-y-1 text-slate-600 dark:text-slate-300 list-disc pl-4">
                                      {alg.weaknesses.map((w, idx) => (
                                        <li key={idx}>{w}</li>
                                      ))}
                                    </ul>
                                  </div>
                                  <div>
                                    <p className="font-semibold text-slate-900 dark:text-white mb-1.5">
                                      Key Hyperparameters to Tune
                                    </p>
                                    <ul className="space-y-1 font-mono text-slate-700 dark:text-slate-300 list-disc pl-4">
                                      {alg.keyHyperparameters.map((hp, idx) => (
                                        <li key={idx}>{hp}</li>
                                      ))}
                                    </ul>
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'statistics' && report && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Recommended Statistical Techniques
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Hypothesis tests, inferential methods, and diagnostic checks tailored to your variables.
            </p>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {report.statisticalTechniques.map((tech, i) => (
              <div key={i} className="p-6 space-y-2">
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                    {tech.technique}
                  </h3>
                  <span className="font-mono text-xs text-indigo-700 dark:text-indigo-400">
                    {tech.columnsInvolved.join(', ')}
                  </span>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300">
                  <strong className="text-slate-900 dark:text-white font-medium">Purpose: </strong>
                  {tech.purpose}
                </p>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  <strong className="text-slate-800 dark:text-slate-200 font-medium">
                    How to interpret:{' '}
                  </strong>
                  {tech.interpretation}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'business' && report && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white mb-4">
              Business Applications & Expected Outcomes
            </h2>
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {report.businessApplications.map((app, idx) => (
                <div key={idx} className="py-4 first:pt-0 last:pb-0 space-y-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-semibold text-sm text-slate-900 dark:text-white">
                      {app.application}
                    </h3>
                    <span className="text-xs font-medium text-teal-700 dark:text-teal-400">
                      Stakeholder: {app.stakeholder}
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    {app.expectedOutcome}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-4">
              Dataset Limitations & Mitigations
            </h3>
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {report.limitations.map((lim, idx) => (
                <div key={idx} className="py-3.5 first:pt-0 last:pb-0 space-y-1 text-sm">
                  <p className="font-semibold text-slate-900 dark:text-white">{lim.limitation}</p>
                  <p className="text-slate-600 dark:text-slate-400">
                    <strong className="text-slate-800 dark:text-slate-200 font-medium">Impact: </strong>
                    {lim.impact}
                  </p>
                  <p className="text-slate-600 dark:text-slate-300">
                    <strong className="text-teal-700 dark:text-teal-400 font-medium">Mitigation: </strong>
                    {lim.mitigation}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {report.risksAndEthics.length > 0 && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white mb-3">
                Risks, Fairness & Governance Considerations
              </h3>
              <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-300 list-disc pl-5">
                {report.risksAndEthics.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {activeTab === 'history' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Saved Analysis History
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Stored locally for your account. Reopen any earlier report or delete old sessions.
              </p>
            </div>
          </div>

          {!isLoggedIn ? (
            <div className="py-12 px-6 text-center space-y-3">
              <Clock className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="font-medium text-sm text-slate-900 dark:text-white">
                Sign in to save your analysis history
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                You can upload files, inspect profiles, and run Gemini analyses without logging in. Sign in or continue as a guest to save reports across refreshes.
              </p>
              <button
                type="button"
                onClick={onRequestLogin}
                className="inline-flex items-center px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition-colors"
              >
                Sign In / Create Account
              </button>
            </div>
          ) : history.length === 0 ? (
            <div className="py-12 px-6 text-center space-y-2">
              <Clock className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="font-medium text-sm text-slate-900 dark:text-white">
                No saved analyses yet
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                Upload a dataset (or load the sample telecom dataset) and click "Analyze with Gemini" to save your first report here.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {history.map((entry) => (
                <div
                  key={entry.id}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <p className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                      {entry.datasetName}
                      {entry.sheetName ? ` (${entry.sheetName})` : ''}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      <span>{new Date(entry.createdAt).toLocaleString()}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {entry.profile.quality.totalRows.toLocaleString()} rows ×{' '}
                        {entry.profile.quality.totalColumns} cols
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Quality {entry.profile.quality.dataQualityScore}/100</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{entry.model}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onReopenHistory(entry)}
                      className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      <span>Reopen</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteHistory(entry.id)}
                      aria-label={`Delete saved report for ${entry.datasetName}`}
                      className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-red-600 hover:border-red-300 dark:hover:text-red-400 dark:hover:border-red-800 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Follow-up Advisor Chat (shown whenever a report is loaded and not on History tab) */}
      {profile && report && activeTab !== 'history' && (
        <AdvisorChat
          profile={profile}
          report={report}
          model={model}
          messages={chatMessages}
          onMessagesChange={onChatMessagesChange}
        />
      )}
    </div>
  );
};
