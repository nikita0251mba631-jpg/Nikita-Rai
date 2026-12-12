import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import type {
  CategoricalStats,
  ClassImbalanceWarning,
  ColumnProfile,
  CorrelationPair,
  DatasetProfile,
  DatasetQualityChecks,
  DatetimeStats,
  InconsistentCategoryIssue,
  InferredColumnType,
  NumericStats,
  ParsedDataset,
} from '../types';

const MISSING_TOKENS = new Set(['', 'na', 'n/a', 'null', 'nan', 'none', 'undefined', '-']);
const BOOLEAN_TRUE = new Set(['true', 'yes', 'y']);
const BOOLEAN_FALSE = new Set(['false', 'no', 'n']);
const ID_COLUMN_NAME_REGEX = /(^id$|_id$|id$|^uuid$|^guid$|key$|code$|account|customer|user_id|order_id|email|phone)/i;

function isMissingValue(val: unknown): boolean {
  if (val === null || val === undefined) return true;
  if (typeof val === 'number') return Number.isNaN(val);
  if (typeof val === 'string') {
    return MISSING_TOKENS.has(val.trim().toLowerCase());
  }
  return false;
}

function parseNumericStrict(val: unknown): number | null {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : null;
  }
  if (typeof val === 'boolean') return null;
  if (typeof val !== 'string') return null;

  const trimmed = val.trim();
  if (!trimmed || MISSING_TOKENS.has(trimmed.toLowerCase())) return null;

  // Support optional leading $ and thousands commas (e.g., "$1,234.50")
  const cleaned = trimmed.replace(/^\$/, '').replace(/,/g, '');
  if (!/^[+-]?(\d+(\.\d+)?|\.\d+)([eE][+-]?\d+)?$/.test(cleaned)) {
    return null;
  }
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function parseDateStrict(val: unknown): number | null {
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.getTime();
  }
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!trimmed || trimmed.length < 6) return null;
  // Exclude pure numeric strings so numbers like "202401" or "12345" aren't treated as dates
  if (/^[+-]?\d+(\.\d+)?$/.test(trimmed)) return null;

  // Must match common date/datetime patterns
  const looksLikeDate =
    /^\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(trimmed) ||
    /^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}/.test(trimmed) ||
    /^[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4}/.test(trimmed);

  if (!looksLikeDate) return null;
  const ms = Date.parse(trimmed);
  if (Number.isNaN(ms)) return null;
  // Sanity check year range 1900..2100
  const year = new Date(ms).getUTCFullYear();
  if (year < 1900 || year > 2100) return null;
  return ms;
}

function isBooleanToken(val: unknown): boolean {
  if (typeof val === 'boolean') return true;
  if (typeof val !== 'string') return false;
  const lower = val.trim().toLowerCase();
  return BOOLEAN_TRUE.has(lower) || BOOLEAN_FALSE.has(lower);
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  const weight = idx - lo;
  return sorted[lo] * (1 - weight) + sorted[hi] * weight;
}

function computeHistogram(sorted: number[], min: number, max: number): NumericStats['histogram'] {
  if (sorted.length === 0) return [];
  if (min === max) {
    return [{ bin: `${Number(min.toFixed(2))}`, count: sorted.length, start: min, end: max }];
  }
  const binCount = Math.min(10, Math.max(4, Math.ceil(Math.sqrt(sorted.length))));
  const width = (max - min) / binCount;
  const bins = Array.from({ length: binCount }, (_, i) => {
    const start = min + i * width;
    const end = i === binCount - 1 ? max : min + (i + 1) * width;
    return {
      bin: `${start.toFixed(1)}–${end.toFixed(1)}`,
      count: 0,
      start,
      end,
    };
  });

  for (const v of sorted) {
    let idx = Math.floor((v - min) / width);
    if (idx >= binCount) idx = binCount - 1;
    if (idx < 0) idx = 0;
    bins[idx].count += 1;
  }
  return bins;
}

function computeNumericStats(values: number[]): NumericStats {
  const n = values.length;
  const sorted = [...values].sort((a, b) => a - b);
  const min = sorted[0];
  const max = sorted[n - 1];
  const sum = sorted.reduce((acc, v) => acc + v, 0);
  const mean = sum / n;
  const median = percentile(sorted, 0.5);
  const q1 = percentile(sorted, 0.25);
  const q3 = percentile(sorted, 0.75);
  const iqr = q3 - q1;

  const variance =
    n > 1 ? sorted.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (n - 1) : 0;
  const stdDev = Math.sqrt(variance);

  let skewness = 0;
  if (n > 2 && stdDev > 0) {
    const m3 = sorted.reduce((acc, v) => acc + ((v - mean) / stdDev) ** 3, 0);
    skewness = (n / ((n - 1) * (n - 2))) * m3;
  }

  const lowerFence = q1 - 1.5 * iqr;
  const upperFence = q3 + 1.5 * iqr;
  const outlierCount = sorted.filter((v) => v < lowerFence || v > upperFence).length;

  return {
    min: Number(min.toFixed(4)),
    max: Number(max.toFixed(4)),
    mean: Number(mean.toFixed(4)),
    median: Number(median.toFixed(4)),
    stdDev: Number(stdDev.toFixed(4)),
    q1: Number(q1.toFixed(4)),
    q3: Number(q3.toFixed(4)),
    iqr: Number(iqr.toFixed(4)),
    skewness: Number(skewness.toFixed(4)),
    outlierCount,
    histogram: computeHistogram(sorted, min, max),
  };
}

function computePearson(xs: (number | null)[], ys: (number | null)[]): number | null {
  let n = 0;
  let sumX = 0;
  let sumY = 0;
  let sumXX = 0;
  let sumYY = 0;
  let sumXY = 0;

  for (let i = 0; i < xs.length; i++) {
    const x = xs[i];
    const y = ys[i];
    if (x === null || y === null) continue;
    n++;
    sumX += x;
    sumY += y;
    sumXX += x * x;
    sumYY += y * y;
    sumXY += x * y;
  }

  if (n < 3) return null;
  const num = n * sumXY - sumX * sumY;
  const den = Math.sqrt((n * sumXX - sumX * sumX) * (n * sumYY - sumY * sumY));
  if (!Number.isFinite(den) || den === 0) return null;
  return Number((num / den).toFixed(4));
}

export function profileDataset(
  fileName: string,
  fileSizeBytes: number,
  headers: string[],
  rows: Record<string, unknown>[],
  sheetName?: string
): { profile: DatasetProfile; sampleRowsForAi: Record<string, unknown>[] } {
  const totalRows = rows.length;
  const totalColumns = headers.length;

  const columns: ColumnProfile[] = [];
  const numericColumnVectors: Record<string, (number | null)[]> = {};

  const constantColumns: string[] = [];
  const highMissingColumns: Array<{ column: string; missingPct: number }> = [];
  const highCardinalityColumns: Array<{ column: string; uniqueCount: number }> = [];
  const suspectedIdColumns: string[] = [];
  const mixedTypeColumns: Array<{ column: string; detectedKinds: string[] }> = [];
  const inconsistentCategoryColumns: InconsistentCategoryIssue[] = [];
  const highlySkewedColumns: Array<{ column: string; skewness: number }> = [];
  const possibleClassImbalances: ClassImbalanceWarning[] = [];

  for (const colName of headers) {
    const rawValues = rows.map((r) => r[colName]);
    const nonNullValues: unknown[] = [];
    let missingCount = 0;

    for (const v of rawValues) {
      if (isMissingValue(v)) {
        missingCount++;
      } else {
        nonNullValues.push(v);
      }
    }

    const nonNullCount = nonNullValues.length;
    const missingPct = totalRows > 0 ? Number(((missingCount / totalRows) * 100).toFixed(2)) : 0;

    const stringValues = nonNullValues.map((v) => String(v).trim());
    const uniqueSet = new Set(stringValues);
    const uniqueCount = uniqueSet.size;
    const sampleValues = Array.from(uniqueSet).slice(0, 5);

    // Check types across non-null values
    const parsedNums: (number | null)[] = rawValues.map((v) =>
      isMissingValue(v) ? null : parseNumericStrict(v)
    );
    const numMatches = parsedNums.filter((n) => n !== null).length;
    const boolMatches = nonNullValues.filter((v) => isBooleanToken(v)).length;
    const dateMatches = nonNullValues
      .map((v) => parseDateStrict(v))
      .filter((d) => d !== null) as number[];

    const numRatio = nonNullCount > 0 ? numMatches / nonNullCount : 0;
    const boolRatio = nonNullCount > 0 ? boolMatches / nonNullCount : 0;
    const dateRatio = nonNullCount > 0 ? dateMatches.length / nonNullCount : 0;

    // Detect mixed types (when a column has substantial mix of numeric and non-numeric non-date strings)
    if (nonNullCount >= 5) {
      const kinds: string[] = [];
      if (numMatches > 0) kinds.push('numeric');
      if (dateMatches.length > 0) kinds.push('datetime');
      const otherTextCount = nonNullCount - numMatches - dateMatches.length;
      if (otherTextCount > 0) kinds.push('text');
      if (kinds.length > 1 && numRatio > 0.05 && numRatio < 0.95) {
        mixedTypeColumns.push({ column: colName, detectedKinds: kinds });
      }
    }

    // Infer column type
    let inferredType: InferredColumnType = 'categorical';
    const uniquenessRatio = nonNullCount > 0 ? uniqueCount / nonNullCount : 0;
    const avgLen =
      stringValues.length > 0
        ? stringValues.reduce((a, s) => a + s.length, 0) / stringValues.length
        : 0;
    const avgWords =
      stringValues.length > 0
        ? stringValues.reduce((a, s) => a + s.split(/\s+/).filter(Boolean).length, 0) /
          stringValues.length
        : 0;

    const looksLikeIdByName = ID_COLUMN_NAME_REGEX.test(colName);
    const looksLikeCodePattern =
      stringValues.length > 0 &&
      stringValues.slice(0, 20).every((s) => /^[A-Za-z0-9_-]{4,36}$/.test(s) && /\d/.test(s));

    if (nonNullCount === 0) {
      inferredType = 'categorical';
    } else if (boolRatio >= 0.95) {
      inferredType = 'boolean';
    } else if (dateRatio >= 0.85) {
      inferredType = 'datetime';
    } else if (
      uniquenessRatio >= 0.92 &&
      nonNullCount >= 10 &&
      (looksLikeIdByName || (numRatio < 0.9 && looksLikeCodePattern))
    ) {
      inferredType = 'id_like';
    } else if (numRatio >= 0.9) {
      const validNums = parsedNums.filter((n): n is number => n !== null);
      const allIntegers = validNums.every((n) => Number.isInteger(n));
      if (looksLikeIdByName && uniquenessRatio >= 0.95 && nonNullCount >= 15 && allIntegers) {
        inferredType = 'id_like';
      } else {
        inferredType = allIntegers ? 'numeric_integer' : 'numeric_float';
      }
    } else if (avgLen > 38 || (avgWords >= 4.5 && uniquenessRatio > 0.5)) {
      inferredType = 'text';
    } else if (uniquenessRatio >= 0.95 && nonNullCount >= 20 && avgLen <= 36) {
      inferredType = looksLikeIdByName ? 'id_like' : 'text';
    } else {
      inferredType = 'categorical';
    }

    let numeric: NumericStats | undefined;
    let categorical: CategoricalStats | undefined;
    let datetime: DatetimeStats | undefined;

    if (inferredType === 'numeric_integer' || inferredType === 'numeric_float') {
      const validNums = parsedNums.filter((n): n is number => n !== null);
      if (validNums.length > 0) {
        numeric = computeNumericStats(validNums);
        numericColumnVectors[colName] = parsedNums;
        if (Math.abs(numeric.skewness) > 1.0 && validNums.length >= 8) {
          highlySkewedColumns.push({ column: colName, skewness: numeric.skewness });
        }
      }
    } else if (inferredType === 'datetime') {
      if (dateMatches.length > 0) {
        const minMs = Math.min(...dateMatches);
        const maxMs = Math.max(...dateMatches);
        const rangeDays = Number(((maxMs - minMs) / (1000 * 60 * 60 * 24)).toFixed(1));
        datetime = {
          earliest: new Date(minMs).toISOString().slice(0, 10),
          latest: new Date(maxMs).toISOString().slice(0, 10),
          rangeDays,
        };
      }
    } else if (inferredType === 'categorical' || inferredType === 'boolean') {
      const freqMap = new Map<string, number>();
      const caseMap = new Map<string, Set<string>>();

      for (const rawVal of nonNullValues) {
        const rawStr = String(rawVal);
        const trimmed = rawStr.trim();
        freqMap.set(trimmed, (freqMap.get(trimmed) ?? 0) + 1);

        const norm = trimmed.toLowerCase().replace(/\s+/g, ' ');
        if (!caseMap.has(norm)) caseMap.set(norm, new Set());
        caseMap.get(norm)!.add(rawStr);
      }

      const sortedFreq = Array.from(freqMap.entries()).sort((a, b) => b[1] - a[1]);
      const topValues = sortedFreq.slice(0, 5).map(([value, count]) => ({
        value,
        count,
        percentage: nonNullCount > 0 ? Number(((count / nonNullCount) * 100).toFixed(1)) : 0,
      }));

      const cardinalityLevel: CategoricalStats['cardinalityLevel'] =
        uniqueCount <= 10 ? 'Low' : uniqueCount <= 50 ? 'Medium' : 'High';

      categorical = { topValues, cardinalityLevel };

      // Check inconsistent casing/whitespace variants
      const inconsistentVariants: string[][] = [];
      for (const variants of caseMap.values()) {
        if (variants.size > 1) {
          inconsistentVariants.push(Array.from(variants).slice(0, 4));
        }
      }
      if (inconsistentVariants.length > 0) {
        inconsistentCategoryColumns.push({
          column: colName,
          examples: inconsistentVariants.slice(0, 3),
        });
      }

      // Check possible class imbalance (for low-cardinality categorical/boolean columns)
      if (sortedFreq.length >= 2 && sortedFreq.length <= 10 && nonNullCount >= 15) {
        const [majVal, majCount] = sortedFreq[0];
        const [minVal, minCount] = sortedFreq[sortedFreq.length - 1];
        const majPct = (majCount / nonNullCount) * 100;
        const minPct = (minCount / nonNullCount) * 100;
        if (majPct >= 75 && minPct <= 15) {
          possibleClassImbalances.push({
            column: colName,
            majorityClass: majVal,
            majorityPct: Number(majPct.toFixed(1)),
            minorityClass: minVal,
            minorityPct: Number(minPct.toFixed(1)),
          });
        }
      }

      if (uniqueCount > 50 || (uniqueCount > 20 && uniquenessRatio > 0.5)) {
        highCardinalityColumns.push({ column: colName, uniqueCount });
      }
    }

    // Quality flags
    if (uniqueCount <= 1 && totalRows > 1) {
      constantColumns.push(colName);
    }
    if (missingPct > 30) {
      highMissingColumns.push({ column: colName, missingPct });
    }
    if (inferredType === 'id_like') {
      suspectedIdColumns.push(colName);
    }

    columns.push({
      name: colName,
      inferredType,
      nonNullCount,
      missingCount,
      missingPct,
      uniqueCount,
      sampleValues,
      numeric,
      categorical,
      datetime,
    });
  }

  // Duplicate row check across full dataset
  const rowHashes = new Set<string>();
  let duplicateRowCount = 0;
  for (const row of rows) {
    const sig = headers.map((h) => String(row[h] ?? '')).join('\u0001');
    if (rowHashes.has(sig)) {
      duplicateRowCount++;
    } else {
      rowHashes.add(sig);
    }
  }

  // Numeric correlation matrix (up to 12 numeric columns)
  const correlationColumns = Object.keys(numericColumnVectors).slice(0, 12);
  const correlationMatrix: number[][] = correlationColumns.map(() =>
    Array(correlationColumns.length).fill(0)
  );
  const strongestCorrelations: CorrelationPair[] = [];

  for (let i = 0; i < correlationColumns.length; i++) {
    correlationMatrix[i][i] = 1;
    for (let j = i + 1; j < correlationColumns.length; j++) {
      const r =
        computePearson(
          numericColumnVectors[correlationColumns[i]],
          numericColumnVectors[correlationColumns[j]]
        ) ?? 0;
      correlationMatrix[i][j] = r;
      correlationMatrix[j][i] = r;
      if (Math.abs(r) >= 0.35) {
        strongestCorrelations.push({
          colA: correlationColumns[i],
          colB: correlationColumns[j],
          pearsonR: r,
        });
      }
    }
  }
  strongestCorrelations.sort((a, b) => Math.abs(b.pearsonR) - Math.abs(a.pearsonR));

  // Estimate memory footprint in JS
  const avgRowSize =
    rows.slice(0, 100).reduce((acc, row) => acc + JSON.stringify(row).length * 2, 0) /
    Math.max(1, Math.min(100, rows.length));
  const estimatedMemoryBytes = Math.round(avgRowSize * totalRows);

  // Compute transparent Data Quality Score (0-100)
  let score = 100;
  const reasons: string[] = [];

  const avgMissingPct =
    columns.length > 0
      ? columns.reduce((acc, c) => acc + c.missingPct, 0) / columns.length
      : 0;
  if (avgMissingPct > 0) {
    const penalty = Math.min(25, Math.round(avgMissingPct * 0.8));
    score -= penalty;
    if (penalty > 2) reasons.push(`-${penalty} for ${avgMissingPct.toFixed(1)}% average missing values`);
  }

  if (highMissingColumns.length > 0) {
    const penalty = Math.min(15, highMissingColumns.length * 4);
    score -= penalty;
    reasons.push(`-${penalty} for ${highMissingColumns.length} high-missing (>30%) column(s)`);
  }

  const dupPct = totalRows > 0 ? (duplicateRowCount / totalRows) * 100 : 0;
  if (duplicateRowCount > 0) {
    const penalty = Math.min(15, Math.max(2, Math.round(dupPct * 0.6)));
    score -= penalty;
    reasons.push(`-${penalty} for ${duplicateRowCount} duplicate row(s)`);
  }

  if (constantColumns.length > 0) {
    const penalty = Math.min(10, constantColumns.length * 3);
    score -= penalty;
    reasons.push(`-${penalty} for ${constantColumns.length} constant column(s)`);
  }

  if (mixedTypeColumns.length > 0) {
    const penalty = Math.min(12, mixedTypeColumns.length * 4);
    score -= penalty;
    reasons.push(`-${penalty} for ${mixedTypeColumns.length} mixed-type column(s)`);
  }

  if (inconsistentCategoryColumns.length > 0) {
    const penalty = Math.min(10, inconsistentCategoryColumns.length * 3);
    score -= penalty;
    reasons.push(`-${penalty} for inconsistent category casing/spacing in ${inconsistentCategoryColumns.length} column(s)`);
  }

  if (highlySkewedColumns.length > 0) {
    const penalty = Math.min(8, highlySkewedColumns.length * 2);
    score -= penalty;
    reasons.push(`-${penalty} for ${highlySkewedColumns.length} highly skewed numeric column(s)`);
  }

  const dataQualityScore = Math.max(10, Math.min(100, Math.round(score)));
  const scoreExplanation =
    reasons.length === 0
      ? 'Excellent structural integrity with minimal missingness, no duplicate records, and consistent data types.'
      : `Score reflects deductions: ${reasons.join('; ')}.`;

  const quality: DatasetQualityChecks = {
    totalRows,
    totalColumns,
    estimatedMemoryBytes,
    duplicateRowCount,
    constantColumns,
    highMissingColumns,
    highCardinalityColumns,
    suspectedIdColumns,
    mixedTypeColumns,
    inconsistentCategoryColumns,
    highlySkewedColumns,
    possibleClassImbalances,
    correlationColumns,
    correlationMatrix,
    strongestCorrelations: strongestCorrelations.slice(0, 12),
    dataQualityScore,
    scoreExplanation,
  };

  const sampledForAi = totalRows > 5000;
  const aiPool = sampledForAi ? sampleRowsUniform(rows, 5000) : rows;
  const sampleRowsForAi = sampleRowsUniform(aiPool, 20);

  return {
    profile: {
      fileName,
      fileSizeBytes,
      sheetName,
      sampledForAi,
      aiSampleRowCount: aiPool.length,
      columns,
      quality,
    },
    sampleRowsForAi,
  };
}

function sampleRowsUniform(
  rows: Record<string, unknown>[],
  targetCount: number
): Record<string, unknown>[] {
  if (rows.length <= targetCount) return rows;
  const step = rows.length / targetCount;
  const result: Record<string, unknown>[] = [];
  for (let i = 0; i < targetCount; i++) {
    result.push(rows[Math.floor(i * step)]);
  }
  return result;
}

export function buildCompactProfileForAi(profile: DatasetProfile) {
  return {
    fileName: profile.fileName,
    sheetName: profile.sheetName ?? null,
    totalRows: profile.quality.totalRows,
    totalColumns: profile.quality.totalColumns,
    sampledForAi: profile.sampledForAi,
    aiPoolSize: profile.aiSampleRowCount,
    dataQualityScore: profile.quality.dataQualityScore,
    duplicateRowCount: profile.quality.duplicateRowCount,
    constantColumns: profile.quality.constantColumns,
    highMissingColumns: profile.quality.highMissingColumns,
    highCardinalityColumns: profile.quality.highCardinalityColumns,
    suspectedIdColumns: profile.quality.suspectedIdColumns,
    mixedTypeColumns: profile.quality.mixedTypeColumns,
    inconsistentCategoryColumns: profile.quality.inconsistentCategoryColumns,
    highlySkewedColumns: profile.quality.highlySkewedColumns,
    possibleClassImbalances: profile.quality.possibleClassImbalances,
    strongestCorrelations: profile.quality.strongestCorrelations,
    columns: profile.columns.map((c) => ({
      name: c.name,
      inferredType: c.inferredType,
      nonNullCount: c.nonNullCount,
      missingPct: c.missingPct,
      uniqueCount: c.uniqueCount,
      sampleValues: c.sampleValues,
      numericStats: c.numeric
        ? {
            min: c.numeric.min,
            max: c.numeric.max,
            mean: c.numeric.mean,
            median: c.numeric.median,
            stdDev: c.numeric.stdDev,
            q1: c.numeric.q1,
            q3: c.numeric.q3,
            skewness: c.numeric.skewness,
            outlierCount: c.numeric.outlierCount,
          }
        : undefined,
      categoricalStats: c.categorical
        ? {
            cardinalityLevel: c.categorical.cardinalityLevel,
            topValues: c.categorical.topValues,
          }
        : undefined,
      datetimeStats: c.datetime,
    })),
  };
}

export function parseCsvText(
  csvText: string,
  fileName: string,
  fileSizeBytes: number
): ParsedDataset {
  if (!csvText || csvText.trim().length === 0) {
    throw new Error('The uploaded CSV file is empty.');
  }

  const result = Papa.parse<Record<string, unknown>>(csvText, {
    header: true,
    skipEmptyLines: 'greedy',
    dynamicTyping: false,
  });

  if (result.errors && result.errors.length > 0 && (!result.data || result.data.length === 0)) {
    throw new Error(`Could not parse CSV: ${result.errors[0].message}`);
  }

  const headers = (result.meta.fields ?? []).filter((h) => h && h.trim().length > 0);
  const rows = (result.data ?? []).filter((row) =>
    headers.some((h) => !isMissingValue(row[h]))
  );

  if (headers.length === 0 || rows.length === 0) {
    throw new Error('The dataset contains no readable columns or data rows.');
  }

  const { profile, sampleRowsForAi } = profileDataset(fileName, fileSizeBytes, headers, rows);

  return {
    fileName,
    fileSizeBytes,
    headers,
    rows,
    profile,
    sampleRowsForAi,
  };
}

export async function parseUploadedFile(
  file: File,
  preferredSheet?: string
): Promise<ParsedDataset> {
  const lowerName = file.name.toLowerCase();
  const isCsv = lowerName.endsWith('.csv');
  const isExcel = lowerName.endsWith('.xlsx') || lowerName.endsWith('.xls');

  if (!isCsv && !isExcel) {
    throw new Error(
      'Unsupported file format. Please upload a .csv, .xlsx, or .xls dataset.'
    );
  }

  if (file.size === 0) {
    throw new Error('The selected file is empty (0 bytes).');
  }

  if (isCsv) {
    const text = await file.text();
    return parseCsvText(text, file.name, file.size);
  }

  // Excel (.xlsx / .xls) via SheetJS
  const buffer = await file.arrayBuffer();
  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
  } catch {
    throw new Error('Could not read Excel workbook. The file may be corrupted or encrypted.');
  }

  const sheetNames = workbook.SheetNames ?? [];
  if (sheetNames.length === 0) {
    throw new Error('The Excel workbook contains no worksheets.');
  }

  const selectedSheet =
    preferredSheet && sheetNames.includes(preferredSheet) ? preferredSheet : sheetNames[0];
  const worksheet = workbook.Sheets[selectedSheet];

  if (!worksheet) {
    throw new Error(`Worksheet "${selectedSheet}" could not be read.`);
  }

  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
    defval: '',
    raw: false,
  });

  if (rawRows.length === 0) {
    throw new Error(`Worksheet "${selectedSheet}" is empty.`);
  }

  const headerSet = new Set<string>();
  for (const r of rawRows.slice(0, 50)) {
    Object.keys(r).forEach((k) => {
      if (k && !k.startsWith('__EMPTY')) headerSet.add(k);
    });
  }
  const headers = Array.from(headerSet);
  if (headers.length === 0) {
    throw new Error(`Worksheet "${selectedSheet}" does not have valid header columns.`);
  }

  const cleanRows = rawRows.filter((row) =>
    headers.some((h) => !isMissingValue(row[h]))
  );

  if (cleanRows.length === 0) {
    throw new Error(`Worksheet "${selectedSheet}" has headers but no data rows.`);
  }

  const { profile, sampleRowsForAi } = profileDataset(
    file.name,
    file.size,
    headers,
    cleanRows,
    selectedSheet
  );

  return {
    fileName: file.name,
    fileSizeBytes: file.size,
    sheetNames,
    selectedSheet,
    headers,
    rows: cleanRows,
    profile,
    sampleRowsForAi,
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatTypeLabel(type: InferredColumnType): string {
  switch (type) {
    case 'numeric_integer':
      return 'Integer';
    case 'numeric_float':
      return 'Float';
    case 'categorical':
      return 'Categorical';
    case 'boolean':
      return 'Boolean';
    case 'datetime':
      return 'Datetime';
    case 'text':
      return 'Free Text';
    case 'id_like':
      return 'ID-like';
  }
}
