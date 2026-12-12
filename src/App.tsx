import React, { useEffect, useState } from 'react';
import { BarChart3, History, LogIn, LogOut, Moon, Sun, UserCheck } from 'lucide-react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth } from './firebase';
import type {
  AdvisorReport,
  AuthSession,
  ChatMessage,
  GeminiModelId,
  HistoryEntry,
  ParsedDataset,
} from './types';
import {
  clearSession,
  deleteHistoryEntry,
  getSavedSession,
  getSavedTheme,
  loadUserHistory,
  saveHistoryEntry,
  saveTheme,
} from './utils/authStorage';
import {
  deleteAnalysisFromFirestore,
  ensureUserProfile,
  loadAnalysesFromFirestore,
  saveAnalysisToFirestore,
  updateAnalysisChatInFirestore,
} from './utils/firestoreHistory';
import {
  buildCompactProfileForAi,
  parseCsvText,
  parseUploadedFile,
} from './utils/datasetProfiler';
import { SAMPLE_DATASET_FILENAME, SAMPLE_TELECOM_CSV } from './utils/sampleDataset';
import { AuthScreen } from './components/AuthScreen';
import { DatasetUploadPanel } from './components/DatasetUploadPanel';
import { AnalysisResultsView, type DashboardTabId } from './components/AnalysisResultsView';

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => getSavedTheme());
  const [session, setSession] = useState<AuthSession | null>(() => getSavedSession());
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [showAuthScreen, setShowAuthScreen] = useState<boolean>(() => !getSavedSession());

  const [activeFile, setActiveFile] = useState<File | null>(null);
  const [dataset, setDataset] = useState<ParsedDataset | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);

  const [selectedModel, setSelectedModel] = useState<GeminiModelId>('gemini-2.5-flash');
  const [businessContext, setBusinessContext] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState('');
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const [report, setReport] = useState<AdvisorReport | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [activeEntryId, setActiveEntryId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<DashboardTabId>('profile');
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    saveTheme(theme);
  }, [theme]);

  // Firebase Auth Readiness Gate
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (firebaseUser) {
        setSession({
          userId: firebaseUser.uid,
          name:
            firebaseUser.displayName ||
            firebaseUser.email?.split('@')[0] ||
            'Google User',
          email: firebaseUser.email || '',
          isGuest: false,
          authProvider: 'google',
          loggedInAt: new Date().toISOString(),
        });
        setShowAuthScreen(false);
      } else {
        const local = getSavedSession();
        if (local && local.authProvider !== 'google') {
          setSession(local);
        } else {
          setSession(null);
        }
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Load history from Cloud Firestore (Google users) or localStorage (local/guest users)
  useEffect(() => {
    if (!authReady) return;
    if (!session) {
      setHistory([]);
      return;
    }

    if (session.authProvider === 'google' && auth.currentUser) {
      let cancelled = false;
      const user = auth.currentUser;
      void (async () => {
        try {
          await ensureUserProfile(user);
          const entries = await loadAnalysesFromFirestore(user);
          if (!cancelled) setHistory(entries);
        } catch (err) {
          console.error('Failed to load Firestore analysis history:', err);
        }
      })();
      return () => {
        cancelled = true;
      };
    }

    setHistory(loadUserHistory(session.userId));
  }, [authReady, session]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleLogout = async () => {
    if (auth.currentUser) {
      try {
        await signOut(auth);
      } catch (err) {
        console.error('Firebase signOut error:', err);
      }
    }
    clearSession();
    setSession(null);
    setShowAuthScreen(true);
    setActiveFile(null);
    setDataset(null);
    setReport(null);
    setChatMessages([]);
    setActiveEntryId(null);
    setParseError(null);
    setAnalysisError(null);
  };

  const handleFileSelected = async (file: File) => {
    setParseError(null);
    setAnalysisError(null);
    setIsParsing(true);
    try {
      const parsed = await parseUploadedFile(file);
      setActiveFile(file);
      setDataset(parsed);
      setReport(null);
      setChatMessages([]);
      setActiveEntryId(null);
      setActiveTab('profile');
      setShowAuthScreen(false);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Unable to parse the selected file.');
    } finally {
      setIsParsing(false);
    }
  };

  const handleSheetChange = async (sheetName: string) => {
    if (!activeFile) return;
    setParseError(null);
    setAnalysisError(null);
    setIsParsing(true);
    try {
      const parsed = await parseUploadedFile(activeFile, sheetName);
      setDataset(parsed);
      setReport(null);
      setChatMessages([]);
      setActiveEntryId(null);
      setActiveTab('profile');
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Unable to switch Excel worksheet.');
    } finally {
      setIsParsing(false);
    }
  };

  const handleLoadSample = () => {
    setParseError(null);
    setAnalysisError(null);
    try {
      const parsed = parseCsvText(
        SAMPLE_TELECOM_CSV,
        SAMPLE_DATASET_FILENAME,
        new Blob([SAMPLE_TELECOM_CSV]).size
      );
      setActiveFile(null);
      setDataset(parsed);
      setReport(null);
      setChatMessages([]);
      setActiveEntryId(null);
      setBusinessContext(
        'Predict customer churn and identify the strongest retention levers and customer segments.'
      );
      setActiveTab('profile');
      setShowAuthScreen(false);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Failed to load sample dataset.');
    }
  };

  const persistEntry = async (entry: HistoryEntry, activeSession: AuthSession) => {
    if (activeSession.authProvider === 'google' && auth.currentUser) {
      await saveAnalysisToFirestore(auth.currentUser, entry);
      setHistory((prev) => [entry, ...prev.filter((item) => item.id !== entry.id)].slice(0, 25));
    } else {
      const updated = saveHistoryEntry(activeSession.userId, entry);
      setHistory(updated);
    }
  };

  const handleAnalyze = async () => {
    if (!dataset || isAnalyzing) return;

    setAnalysisError(null);
    setIsAnalyzing(true);
    setAnalysisProgress('Preparing compact profile summary...');

    const progressTimers = [
      setTimeout(() => setAnalysisProgress(`Querying ${selectedModel}...`), 700),
      setTimeout(() => setAnalysisProgress('Ranking candidate ML algorithms...'), 3200),
      setTimeout(() => setAnalysisProgress('Validating structured advisory output...'), 6500),
    ];

    try {
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profileSummary: buildCompactProfileForAi(dataset.profile),
          sampleRows: dataset.sampleRowsForAi,
          businessContext,
          model: selectedModel,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Gemini analysis request failed.');
      }

      const generatedReport = data.report as AdvisorReport;

      if (session) {
        const entryId = `rep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        const entry: HistoryEntry = {
          id: entryId,
          userId: session.userId,
          datasetName: dataset.fileName,
          sheetName: dataset.selectedSheet,
          createdAt: new Date().toISOString(),
          model: selectedModel,
          businessContext,
          profile: dataset.profile,
          previewRows: dataset.rows.slice(0, 10),
          sampleRowsForAi: dataset.sampleRowsForAi,
          report: generatedReport,
          chatMessages: [],
        };

        await persistEntry(entry, session);
        setActiveEntryId(entryId);
      } else {
        setActiveEntryId(null);
      }

      setReport(generatedReport);
      setChatMessages([]);
      setActiveTab('overview');
    } catch (err) {
      setAnalysisError(
        err instanceof Error
          ? err.message
          : 'An unexpected error occurred while contacting Gemini.'
      );
    } finally {
      progressTimers.forEach(clearTimeout);
      setIsAnalyzing(false);
      setAnalysisProgress('');
    }
  };

  const handleChatMessagesChange = (nextMessages: ChatMessage[]) => {
    setChatMessages(nextMessages);
    if (!session || !activeEntryId) return;

    if (session.authProvider === 'google' && auth.currentUser) {
      const user = auth.currentUser;
      setHistory((prev) =>
        prev.map((item) =>
          item.id === activeEntryId ? { ...item, chatMessages: nextMessages } : item
        )
      );
      void updateAnalysisChatInFirestore(user, activeEntryId, nextMessages).catch((err) => {
        console.error('Failed to sync chat update to Firestore:', err);
      });
      return;
    }

    const existing = history.find((h) => h.id === activeEntryId);
    if (existing) {
      const updated = saveHistoryEntry(session.userId, {
        ...existing,
        chatMessages: nextMessages,
      });
      setHistory(updated);
    }
  };

  const handleReopenHistory = (entry: HistoryEntry) => {
    setActiveFile(null);
    setParseError(null);
    setAnalysisError(null);
    setSelectedModel(entry.model);
    setBusinessContext(entry.businessContext);
    setDataset({
      fileName: entry.datasetName,
      fileSizeBytes: entry.profile.fileSizeBytes,
      selectedSheet: entry.sheetName,
      headers: entry.profile.columns.map((c) => c.name),
      rows: entry.previewRows,
      profile: entry.profile,
      sampleRowsForAi: entry.sampleRowsForAi,
    });
    setReport(entry.report);
    setChatMessages(entry.chatMessages ?? []);
    setActiveEntryId(entry.id);
    setActiveTab('overview');
  };

  const handleDeleteHistory = (entryId: string) => {
    if (!session) return;
    if (session.authProvider === 'google' && auth.currentUser) {
      const user = auth.currentUser;
      setHistory((prev) => prev.filter((item) => item.id !== entryId));
      if (activeEntryId === entryId) setActiveEntryId(null);
      void deleteAnalysisFromFirestore(user, entryId).catch((err) => {
        console.error('Failed to delete report from Firestore:', err);
      });
      return;
    }

    const updated = deleteHistoryEntry(session.userId, entryId);
    setHistory(updated);
    if (activeEntryId === entryId) {
      setActiveEntryId(null);
    }
  };

  const handleAuthenticated = (newSession: AuthSession) => {
    setSession(newSession);
    setShowAuthScreen(false);
    if (dataset && report && !activeEntryId) {
      const entryId = `rep_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const entry: HistoryEntry = {
        id: entryId,
        userId: newSession.userId,
        datasetName: dataset.fileName,
        sheetName: dataset.selectedSheet,
        createdAt: new Date().toISOString(),
        model: selectedModel,
        businessContext,
        profile: dataset.profile,
        previewRows: dataset.rows.slice(0, 10),
        sampleRowsForAi: dataset.sampleRowsForAi,
        report,
        chatMessages,
      };
      setActiveEntryId(entryId);
      void persistEntry(entry, newSession).catch((err) => {
        console.error('Failed to persist pending report after sign-in:', err);
      });
    }
    if (!dataset) {
      setActiveTab('profile');
    }
  };

  if (showAuthScreen && !session) {
    return (
      <AuthScreen
        theme={theme}
        onToggleTheme={toggleTheme}
        onAuthenticated={handleAuthenticated}
        onUploadWithoutLogin={handleFileSelected}
        onLoadSampleWithoutLogin={handleLoadSample}
        hasActiveDataset={Boolean(dataset)}
        onReturnToWorkspace={() => setShowAuthScreen(false)}
        uploadError={parseError}
        isParsing={isParsing}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 flex flex-col">
      {/* Top Bar (Strict 3-zone layout) */}
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
              <BarChart3 className="w-4 h-4" />
            </div>
            <span className="font-display text-base sm:text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
              AI-Powered Data Analytics Advisor
            </span>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
            <button
              type="button"
              onClick={() => setActiveTab(report ? 'overview' : 'profile')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Workspace
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('history')}
              className="hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
            >
              <History className="w-4 h-4" />
              <span>History ({history.length})</span>
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            {session && (
              <div className="hidden sm:flex items-center gap-1.5 text-sm text-slate-700 dark:text-slate-200 whitespace-nowrap">
                <UserCheck className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <span className="font-medium max-w-[140px] truncate">{session.name}</span>
              </div>
            )}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            {session ? (
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Logout</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setShowAuthScreen(true)}
                className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-xs font-medium text-white transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Workspace */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        <DatasetUploadPanel
          dataset={dataset}
          parseError={parseError}
          isParsing={isParsing}
          selectedModel={selectedModel}
          onModelChange={setSelectedModel}
          businessContext={businessContext}
          onBusinessContextChange={setBusinessContext}
          onFileSelected={handleFileSelected}
          onSheetChange={handleSheetChange}
          onLoadSample={handleLoadSample}
          onAnalyze={handleAnalyze}
          isAnalyzing={isAnalyzing}
          analysisProgress={analysisProgress}
          analysisError={analysisError}
          hasReport={Boolean(report)}
        />

        {(dataset || report || activeTab === 'history' || history.length > 0) && (
          <AnalysisResultsView
            activeTab={activeTab}
            onTabChange={setActiveTab}
            profile={dataset?.profile ?? null}
            report={report}
            model={selectedModel}
            businessContext={businessContext}
            theme={theme}
            isAnalyzing={isAnalyzing}
            onRerunAnalysis={handleAnalyze}
            chatMessages={chatMessages}
            onChatMessagesChange={handleChatMessagesChange}
            history={history}
            onReopenHistory={handleReopenHistory}
            onDeleteHistory={handleDeleteHistory}
            isLoggedIn={Boolean(session)}
            onRequestLogin={() => setShowAuthScreen(true)}
          />
        )}
      </main>
    </div>
  );
}
