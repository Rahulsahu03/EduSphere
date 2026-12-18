'use client';

import React, { useState } from 'react';
import { PlusCircle } from 'lucide-react';
import { DashboardShell } from '@/components/DashboardShell';

export default function AuthorDashboardPage() {
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSavedMsg(`Draft course "${title}" (${slug}) prepared for publishing.`);
    setTitle('');
    setSlug('');
  }

  return (
    <DashboardShell
      title="Course Author Dashboard"
      subtitle="Build courses, organize topics & lessons, and manage content versions."
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-slate-900">Create New Course Draft</h2>
          {savedMsg && (
            <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
              {savedMsg}
            </div>
          )}
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Course Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Distributed Systems in Practice"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">URL Slug</label>
              <input
                type="text"
                required
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="e.g., distributed-systems-practice"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              <PlusCircle className="h-4 w-4" />
              Save Draft
            </button>
          </form>
        </section>
      </div>
    </DashboardShell>
  );
}
