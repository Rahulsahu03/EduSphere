'use client';

import React, { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { DashboardShell } from '@/components/DashboardShell';

export default function AssessorDashboardPage() {
  const [score, setScore] = useState(85);
  const [feedback, setFeedback] = useState('Strong architecture and clean test coverage.');
  const [graded, setGraded] = useState(false);

  return (
    <DashboardShell
      title="Assessor Dashboard"
      subtitle="Evaluate pending learner submissions using structured rubrics."
    >
      <section className="max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Submission: Taylor Learner</h2>
            <p className="text-xs text-slate-500">Assignment: PostgreSQL Schema & RBAC Design</p>
          </div>
          <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
            {graded ? 'GRADED' : 'PENDING'}
          </span>
        </div>

        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Rubric Score (%)</label>
            <input
              type="number"
              min={0}
              max={100}
              value={score}
              onChange={(e) => setScore(Number(e.target.value))}
              className="w-32 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Assessor Feedback</label>
            <textarea
              rows={3}
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              className="w-full rounded-lg border border-slate-300 p-2.5 text-sm"
            />
          </div>
          <button
            type="button"
            onClick={() => setGraded(true)}
            className="flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <CheckCircle2 className="h-4 w-4" />
            Submit Grade
          </button>
        </div>
      </section>
    </DashboardShell>
  );
}
