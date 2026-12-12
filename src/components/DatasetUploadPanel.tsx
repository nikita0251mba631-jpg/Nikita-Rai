import React, { useRef, useState } from 'react';
import {
  UploadCloud,
  FileSpreadsheet,
  Sparkles,
  RefreshCw,
  AlertCircle,
  Database,
  ChevronDown,
} from 'lucide-react';
import type { GeminiModelId, ParsedDataset } from '../types';
import { formatBytes } from '../utils/datasetProfiler';

interface DatasetUploadPanelProps {
  dataset: ParsedDataset | null;
  parseError: string | null;
  isParsing: boolean;
  selectedModel: GeminiModelId;
  onModelChange: (model: GeminiModelId) => void;
  businessContext: string;
  onBusinessContextChange: (val: string) => void;
  onFileSelected: (file: File) => void;
  onSheetChange: (sheetName: string) => void;
  onLoadSample: () => void;
  onAnalyze: () => void;
  isAnalyzing: boolean;
  analysisProgress: string;
  analysisError: string | null;
  hasReport: boolean;
}

export const DatasetUploadPanel: React.FC<DatasetUploadPanelProps> = ({
  dataset,
  parseError,
  isParsing,
  selectedModel,
  onModelChange,
  businessContext,
  onBusinessContextChange,
  onFileSelected,
  onSheetChange,
  onLoadSample,
  onAnalyze,
  isAnalyzing,
  analysisProgress,
  analysisError,
  hasReport,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) onFileSelected(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onFileSelected(file);
    e.target.value = '';
  };

  const previewRows = dataset ? dataset.rows.slice(0, 10) : [];
  const previewHeaders = dataset ? dataset.profile.columns.map((c) => c.name) : [];

  return (
    <section className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Dropzone */}
        <div className="lg:col-span-7 flex flex-col">
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            role="button"
            tabIndex={0}
            aria-label="Upload CSV or Excel dataset"
            className={`flex-1 flex flex-col items-center justify-center text-center p-8 rounded-xl border-2 border-dashed cursor-pointer transition-colors ${
              isDragging
                ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/30'
                : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-indigo-400 dark:hover:border-indigo-500'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              onChange={handleFileChange}
              className="hidden"
            />
            <div className="w-12 h-12 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-4">
              <UploadCloud className="w-6 h-6" />
            </div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              {isParsing ? 'Parsing dataset...' : 'Drop your CSV or Excel file here'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5 max-w-md">
              Supports <span className="font-mono">.csv</span>, <span className="font-mono">.xlsx</span>, and{' '}
              <span className="font-mono">.xls</span>. Full statistical profiling runs locally in your browser.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <span className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 transition-colors whitespace-nowrap">
                Browse Files
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onLoadSample();
                }}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
              >
                Load sample dataset
              </button>
            </div>
          </div>
        </div>

        {/* Analysis Configuration Card */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Advisor Configuration
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                Structured JSON output
              </span>
            </div>

            <div>
              <label
                htmlFor="gemini-model-select"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Gemini Model
              </label>
              <div className="relative">
                <select
                  id="gemini-model-select"
                  value={selectedModel}
                  onChange={(e) => onModelChange(e.target.value as GeminiModelId)}
                  className="w-full appearance-none pl-3.5 pr-10 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="gemini-2.5-flash">gemini-2.5-flash (Fast & Balanced)</option>
                  <option value="gemini-2.5-pro">gemini-2.5-pro (Deep Reasoning)</option>
                </select>
                <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div>
              <label
                htmlFor="business-context-input"
                className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Business context / goal (optional)
              </label>
              <textarea
                id="business-context-input"
                rows={3}
                value={businessContext}
                onChange={(e) => onBusinessContextChange(e.target.value)}
                placeholder="e.g., Reduce 90-day customer churn while keeping false positives low for retention outreach."
                className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
              />
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <button
              type="button"
              disabled={!dataset || isAnalyzing || isParsing}
              onClick={onAnalyze}
              className="w-full py-2.5 px-4 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:bg-slate-300 dark:disabled:bg-slate-800 disabled:text-slate-500 text-white text-sm font-medium transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
            >
              {isAnalyzing ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>{analysisProgress || 'Analyzing dataset...'}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>{hasReport ? 'Re-run Gemini Analysis' : 'Analyze with Gemini'}</span>
                </>
              )}
            </button>

            {dataset && dataset.profile.sampledForAi && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Full dataset ({dataset.profile.quality.totalRows.toLocaleString()} rows) profiled locally; 5,000-row sample pool & 20 representative rows prepared for Gemini.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Parse Error */}
      {parseError && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 flex items-start gap-3 text-sm text-red-700 dark:text-red-300"
        >
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Unable to load dataset</p>
            <p className="mt-0.5">{parseError}</p>
          </div>
        </div>
      )}

      {/* Analysis Error with Retry */}
      {analysisError && (
        <div
          role="alert"
          className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-sm text-red-700 dark:text-red-300"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Gemini Analysis Failed</p>
              <p className="mt-0.5">{analysisError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onAnalyze}
            disabled={!dataset || isAnalyzing}
            className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 self-start sm:self-center"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Loaded File Metadata & 10-row Preview Table */}
      {dataset && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <FileSpreadsheet className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <div className="min-w-0">
                <p className="font-display font-semibold text-slate-900 dark:text-white truncate">
                  {dataset.fileName}
                </p>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                  <span>{formatBytes(dataset.fileSizeBytes)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{dataset.profile.quality.totalRows.toLocaleString()} rows</span>
                  <span aria-hidden="true">·</span>
                  <span>{dataset.profile.quality.totalColumns} columns</span>
                  <span aria-hidden="true">·</span>
                  <span>Quality {dataset.profile.quality.dataQualityScore}/100</span>
                </div>
              </div>
            </div>

            {dataset.sheetNames && dataset.sheetNames.length > 1 && (
              <div className="flex items-center gap-2">
                <label
                  htmlFor="excel-sheet-select"
                  className="text-xs font-medium text-slate-600 dark:text-slate-400 whitespace-nowrap"
                >
                  Worksheet:
                </label>
                <select
                  id="excel-sheet-select"
                  value={dataset.selectedSheet ?? dataset.sheetNames[0]}
                  onChange={(e) => onSheetChange(e.target.value)}
                  className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {dataset.sheetNames.map((sheet) => (
                    <option key={sheet} value={sheet}>
                      {sheet}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {previewRows.length > 0 && (
            <div>
              <div className="px-6 py-2.5 bg-slate-50 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span className="flex items-center gap-1.5 font-medium">
                  <Database className="w-3.5 h-3.5" />
                  <span>Preview (first {previewRows.length} rows)</span>
                </span>
                <span className="tabular-nums">Showing all {previewHeaders.length} columns</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900">
                      <th className="py-2.5 px-3 font-medium text-slate-500 dark:text-slate-400 tabular-nums w-10">
                        #
                      </th>
                      {previewHeaders.map((col) => (
                        <th
                          key={col}
                          className="py-2.5 px-3 font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
                        >
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                    {previewRows.map((row, rIdx) => (
                      <tr
                        key={rIdx}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-2 px-3 text-slate-400 dark:text-slate-500 font-mono tabular-nums">
                          {rIdx + 1}
                        </td>
                        {previewHeaders.map((col) => {
                          const raw = row[col];
                          const str =
                            raw === null || raw === undefined || String(raw).trim() === ''
                              ? '—'
                              : String(raw);
                          return (
                            <td
                              key={col}
                              className={`py-2 px-3 whitespace-nowrap max-w-[220px] truncate tabular-nums ${
                                str === '—'
                                  ? 'text-slate-400 dark:text-slate-600 italic'
                                  : 'text-slate-700 dark:text-slate-300'
                              }`}
                              title={str}
                            >
                              {str}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
