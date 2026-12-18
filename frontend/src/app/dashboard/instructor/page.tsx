import { AlertTriangle, Users, TrendingUp } from 'lucide-react';
import { DashboardShell } from '@/components/DashboardShell';

export default function InstructorDashboardPage() {
  return (
    <DashboardShell
      title="Instructor Dashboard"
      subtitle="Monitor cohort performance, enrollments, and at-risk learner indicators from FastAPI."
    >
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Users className="h-4 w-4 text-indigo-600" /> Active Students
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">128</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <TrendingUp className="h-4 w-4 text-emerald-600" /> Avg Completion
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">74%</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <AlertTriangle className="h-4 w-4 text-amber-600" /> At-Risk Learners
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-600">6</p>
        </div>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="mb-3 text-lg font-semibold text-slate-900">At-Risk Learner Alerts (FastAPI Analytics)</h2>
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Rule: Completion &lt; 40% and inactive &ge; 7 days, OR average assessment score &lt; 60%.
        </div>
      </section>
    </DashboardShell>
  );
}
