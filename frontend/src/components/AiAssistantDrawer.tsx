'use client';

import React, { useState, useRef } from 'react';

interface SourceRef {
  id: string;
  title: string;
  sourceType: string;
  sourceId: string;
}

interface Message {
  role: 'user' | 'assistant';
  text: string;
  sources?: SourceRef[];
  correlationId?: string;
}

export function AiAssistantDrawer({ token }: { token?: string }) {
  const [query, setQuery] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const rawApiUrl = process.env.NEXT_PUBLIC_API_URL;
  const apiUrl = rawApiUrl && !rawApiUrl.includes('<') ? rawApiUrl : '/api/v1';

  async function handleAsk(e: React.FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;

    const userMsg: Message = { role: 'user', text: query };
    setMessages((prev) => [...prev, userMsg]);
    setQuery('');
    setLoading(true);
    setError(null);

    abortRef.current = new AbortController();
    try {
      const res = await fetch(`${apiUrl}/ai/assistant`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ query: userMsg.text }),
        signal: abortRef.current.signal,
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData?.error?.message || 'AI Assistant unavailable');
      }

      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: data.answer,
          sources: data.sources,
          correlationId: data.correlationId,
        },
      ]);
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        setError('Request cancelled.');
      } else {
        setError((err as Error).message || 'AI service unavailable. Core LMS workflows remain active.');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <aside aria-label="AI Learning Assistant" className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <h3 className="text-base font-semibold text-slate-900">EduSphere AI Learning Assistant</h3>
      <p className="text-xs text-slate-500">Grounded in authorized course materials</p>

      <div className="my-3 max-h-64 space-y-2 overflow-y-auto">
        {messages.length === 0 && (
          <p className="text-sm text-slate-400">Ask a question about your enrolled courses or assessments.</p>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`rounded-lg p-2.5 text-sm ${m.role === 'user' ? 'bg-indigo-50 text-indigo-950' : 'bg-slate-100 text-slate-800'}`}>
            <p>{m.text}</p>
            {m.sources && m.sources.length > 0 && (
              <div className="mt-1.5 text-xs text-slate-500">
                Sources: {m.sources.map((s) => s.title).join(', ')}
              </div>
            )}
          </div>
        ))}
      </div>

      {error && <p role="alert" className="mb-2 text-xs text-red-600">{error}</p>}

      <form onSubmit={handleAsk} className="flex gap-2">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Ask about a lesson..."
          className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
        />
        {loading ? (
          <button
            type="button"
            onClick={() => abortRef.current?.abort()}
            className="rounded-lg bg-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700"
          >
            Cancel
          </button>
        ) : (
          <button
            type="submit"
            className="rounded-lg bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Ask
          </button>
        )}
      </form>
    </aside>
  );
}
