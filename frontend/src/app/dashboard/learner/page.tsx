'use client';

import { Award, BookOpen, CheckCircle2, Lock, PlayCircle } from 'lucide-react';
import { DashboardShell } from '@/components/DashboardShell';
import { AiAssistantDrawer } from '@/components/AiAssistantDrawer';

const LESSONS = [
  { id: '1', title: '1.1 Service Boundaries & PostgreSQL', duration: '20m', status: 'completed' },
  { id: '2', title: '1.2 Role-Based Access Control (RBAC)', duration: '25m', status: 'unlocked' },
  { id: '3', title: '1.3 Sequential Unlocking & Transactions', duration: '30m', status: 'locked' },
];

export default function LearnerDashboardPage() {
  return (
    <DashboardShell
      title="Learner Dashboard"
      subtitle="Continue learning, track sequential lesson progress, and earn verified certificates."
    >
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <BookOpen className="h-4 w-4 text-indigo-600" /> Enrolled Courses
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">2</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Overall Progress
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">33%</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Award className="h-4 w-4 text-amber-600" /> Certificates Earned
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">1</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-900">Full-Stack TypeScript & Distributed Systems</h2>
                <p className="text-xs text-slate-500">Sequential lesson unlocking enforced server-side</p>
              </div>
              <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">1 / 3 Lessons</span>
            </div>

            <div className="space-y-2.5">
              {LESSONS.map((lesson) => (
                <div
                  key={lesson.id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 p-3.5"
                >
                  <div className="flex items-center gap-3">
                    {lesson.status === 'completed' ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                    ) : lesson.status === 'unlocked' ? (
                      <PlayCircle className="h-5 w-5 text-indigo-600" />
                    ) : (
                      <Lock className="h-5 w-5 text-slate-400" />
                    )}
                    <div>
                      <p className="text-sm font-medium text-slate-900">{lesson.title}</p>
                      <p className="text-xs text-slate-500">{lesson.duration}</p>
                    </div>
                  </div>
                  <span
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                      lesson.status === 'completed'
                        ? 'bg-emerald-50 text-emerald-700'
                        : lesson.status === 'unlocked'
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {lesson.status === 'completed' ? 'Completed' : lesson.status === 'unlocked' ? 'Continue' : 'Locked'}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>

        <AiAssistantDrawer />
      </div>
    </DashboardShell>
  );
}
