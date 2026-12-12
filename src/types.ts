export type GeminiModelId = 'gemini-2.5-flash' | 'gemini-2.5-pro';

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  salt: string;
  createdAt: string;
}

export interface AuthSession {
  userId: string;
  name: string;
  email: string;
  isGuest: boolean;
  authProvider?: 'local' | 'guest' | 'google';
  loggedInAt: string;
}

export type InferredColumnType =
  | 'numeric_integer'
  | 'numeric_float'
  | 'categorical'
  | 'boolean'
  | 'datetime'
  | 'text'
  | 'id_like';

export interface NumericStats {
  min: number;
  max: number;
  mean: number;
  median: number;
  stdDev: number;
  q1: number;
  q3: number;
  iqr: number;
  skewness: number;
  outlierCount: number;
  histogram: Array<{ bin: string; count: number; start: number; end: number }>;
}

export interface CategoricalStats {
  topValues: Array<{ value: string; count: number; percentage: number }>;
  cardinalityLevel: 'Low' | 'Medium' | 'High';
}

export interface DatetimeStats {
  earliest: string;
  latest: string;
  rangeDays: number;
}

export interface ColumnProfile {
  name: string;
  inferredType: InferredColumnType;
  nonNullCount: number;
  missingCount: number;
  missingPct: number;
  uniqueCount: number;
  sampleValues: string[];
  numeric?: NumericStats;
  categorical?: CategoricalStats;
  datetime?: DatetimeStats;
}

export interface CorrelationPair {
  colA: string;
  colB: string;
  pearsonR: number;
}

export interface ClassImbalanceWarning {
  column: string;
  majorityClass: string;
  majorityPct: number;
  minorityClass: string;
  minorityPct: number;
}

export interface InconsistentCategoryIssue {
  column: string;
  examples: string[][];
}

export interface DatasetQualityChecks {
  totalRows: number;
  totalColumns: number;
  estimatedMemoryBytes: number;
  duplicateRowCount: number;
  constantColumns: string[];
  highMissingColumns: Array<{ column: string; missingPct: number }>;
  highCardinalityColumns: Array<{ column: string; uniqueCount: number }>;
  suspectedIdColumns: string[];
  mixedTypeColumns: Array<{ column: string; detectedKinds: string[] }>;
  inconsistentCategoryColumns: InconsistentCategoryIssue[];
  highlySkewedColumns: Array<{ column: string; skewness: number }>;
  possibleClassImbalances: ClassImbalanceWarning[];
  correlationColumns: string[];
  correlationMatrix: number[][];
  strongestCorrelations: CorrelationPair[];
  dataQualityScore: number;
  scoreExplanation: string;
}

export interface DatasetProfile {
  fileName: string;
  fileSizeBytes: number;
  sheetName?: string;
  sampledForAi: boolean;
  aiSampleRowCount: number;
  columns: ColumnProfile[];
  quality: DatasetQualityChecks;
}

export interface ParsedDataset {
  fileName: string;
  fileSizeBytes: number;
  sheetNames?: string[];
  selectedSheet?: string;
  headers: string[];
  rows: Record<string, unknown>[];
  profile: DatasetProfile;
  sampleRowsForAi: Record<string, unknown>[];
}

export interface PreprocessingStep {
  step: string;
  columns: string[];
  reason: string;
  suggestedMethod: string;
}

export interface FeatureEngineeringIdea {
  idea: string;
  columns: string[];
  benefit: string;
}

export interface AlgorithmRanking {
  rank: number;
  algorithm: string;
  suitabilityScore: number;
  whyItFits: string;
  strengths: string[];
  weaknesses: string[];
  keyHyperparameters: string[];
  complexity: string;
}

export interface AnalyticalObjective {
  objective: string;
  problemType: string;
  targetVariable: string | null;
  inputVariables: string[];
  businessValue: string;
  algorithmRankings: AlgorithmRanking[];
  bestAlgorithm: {
    name: string;
    justification: string;
  };
  evaluationMetrics: string[];
  validationStrategy: string;
}

export interface StatisticalTechnique {
  technique: string;
  purpose: string;
  columnsInvolved: string[];
  interpretation: string;
}

export interface BusinessApplication {
  application: string;
  expectedOutcome: string;
  stakeholder: string;
}

export interface LimitationItem {
  limitation: string;
  impact: string;
  mitigation: string;
}

export interface AdvisorReport {
  datasetOverview: {
    summary: string;
    likelyDomain: string;
    granularity: string;
    keyObservations: string[];
  };
  dataQuality: {
    missingValueIssues: string[];
    otherIssues: string[];
    preprocessingSteps: PreprocessingStep[];
  };
  featureEngineering: FeatureEngineeringIdea[];
  analyticalObjectives: AnalyticalObjective[];
  statisticalTechniques: StatisticalTechnique[];
  businessApplications: BusinessApplication[];
  limitations: LimitationItem[];
  risksAndEthics: string[];
  nextSteps: string[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}

export interface HistoryEntry {
  id: string;
  userId: string;
  datasetName: string;
  sheetName?: string;
  createdAt: string;
  model: GeminiModelId;
  businessContext: string;
  profile: DatasetProfile;
  previewRows: Record<string, unknown>[];
  sampleRowsForAi: Record<string, unknown>[];
  report: AdvisorReport;
  chatMessages: ChatMessage[];
}
