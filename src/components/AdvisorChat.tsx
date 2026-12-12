import React, { useRef, useState } from 'react';
import { MessageSquare, Send, Loader2, AlertCircle } from 'lucide-react';
import type { AdvisorReport, ChatMessage, DatasetProfile, GeminiModelId } from '../types';
import { buildCompactProfileForAi } from '../utils/datasetProfiler';

interface AdvisorChatProps {
  profile: DatasetProfile;
  report: AdvisorReport;
  model: GeminiModelId;
  messages: ChatMessage[];
  onMessagesChange: (messages: ChatMessage[]) => void;
}

export const AdvisorChat: React.FC<AdvisorChatProps> = ({
  profile,
  report,
  model,
  messages,
  onMessagesChange,
}) => {
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const starterQuestions = [
    `Which preprocessing step is highest priority for ${profile.fileName}?`,
    report.analyticalObjectives[0]
      ? `Why did ${report.analyticalObjectives[0].bestAlgorithm.name} rank #1 for "${report.analyticalObjectives[0].objective}"?`
      : 'What baseline model should I train first?',
    'Give me a concise Python scikit-learn pipeline outline for this dataset.',
  ];

  const sendQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || sending) return;

    setError(null);
    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };

    const nextMessages = [...messages, userMsg];
    onMessagesChange(nextMessages);
    setInput('');
    setSending(true);

    setTimeout(() => {
      listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
    }, 50);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profileSummary: buildCompactProfileForAi(profile),
          analysisResult: report,
          messages: nextMessages.slice(-10).map((m) => ({ role: m.role, content: m.content })),
          question: trimmed,
          model,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to reach the advisor.');
      }

      const assistantMsg: ChatMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        content: data.reply,
        timestamp: new Date().toISOString(),
      };
      onMessagesChange([...nextMessages, assistantMsg]);
      setTimeout(() => {
        listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
      }, 50);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to get a response.');
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  return (
    <section
      aria-label="Ask the advisor follow-up chat"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
    >
      <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <MessageSquare className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Ask the Advisor
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Follow up on algorithms, preprocessing code, feature engineering, or trade-offs for {profile.fileName}
            </p>
          </div>
        </div>
        <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
          {model}
        </span>
      </div>

      {/* Chat Transcript */}
      <div
        ref={listRef}
        className="max-h-96 overflow-y-auto px-6 py-5 space-y-4 bg-slate-50/60 dark:bg-slate-950/40"
      >
        {messages.length === 0 ? (
          <div className="space-y-3">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Ask any question grounded in your dataset profile and the report above. Try one of these prompts:
            </p>
            <div className="flex flex-wrap gap-2">
              {starterQuestions.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void sendQuestion(q)}
                  className="text-left text-xs px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-indigo-400 dark:hover:border-indigo-500 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-3xl rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200'
                }`}
              >
                {m.content}
              </div>
            </div>
          ))
        )}

        {sending && (
          <div className="flex justify-start">
            <div className="px-4 py-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm text-slate-500 dark:text-slate-400 flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
              <span>Advisor is thinking...</span>
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="px-6 py-2.5 bg-red-50 dark:bg-red-950/40 border-t border-red-200 dark:border-red-900 flex items-center gap-2 text-xs text-red-700 dark:text-red-300">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex items-center gap-3 bg-white dark:bg-slate-900"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about feature importance, imbalance handling, hyperparameters, or code..."
          aria-label="Ask the advisor a follow-up question"
          disabled={sending}
          className="flex-1 px-4 py-2.5 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-medium transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <Send className="w-4 h-4" />
          <span>Send</span>
        </button>
      </form>
    </section>
  );
};
