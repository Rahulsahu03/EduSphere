import { ShieldCheck, Users, BookOpen, Activity } from 'lucide-react';
import { DashboardShell } from '@/components/DashboardShell';

export default function AdminDashboardPage() {
  return (
    <DashboardShell
      title="Admin Dashboard"
      subtitle="Manage platform users, roles, system health, and immutable audit logs."
    >
      <div className="mb-6 grid gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Users className="h-4 w-4 text-indigo-600" /> Total Users
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">5</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <BookOpen className="h-4 w-4 text-emerald-600" /> Published Courses
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">3</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <ShieldCheck className="h-4 w-4 text-purple-600" /> RBAC Policies
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">Active</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Activity className="h-4 w-4 text-rose-600" /> System Health
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-600">99.9%</p>
        </div>
      </div>
    </DashboardShell>
  );
}
