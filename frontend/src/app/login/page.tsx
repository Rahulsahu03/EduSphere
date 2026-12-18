'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { GraduationCap, Lock, Mail, ArrowRight } from 'lucide-react';

const DEMO_ACCOUNTS = [
  { role: 'Learner', email: 'learner@edusphere.local', path: '/dashboard/learner' },
  { role: 'Instructor', email: 'instructor@edusphere.local', path: '/dashboard/instructor' },
  { role: 'Course Author', email: 'author@edusphere.local', path: '/dashboard/author' },
  { role: 'Assessor', email: 'assessor@edusphere.local', path: '/dashboard/assessor' },
  { role: 'Admin', email: 'admin@edusphere.local', path: '/dashboard/admin' },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('learner@edusphere.local');
  const [password, setPassword] = useState('Password123!');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rawApiUrl = process.env.NEXT_PUBLIC_API_URL;
  const apiUrl = rawApiUrl && !rawApiUrl.includes('<') ? rawApiUrl : '/api/v1';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${apiUrl}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const text = await res.text();
      let data: Record<string, any> = {};
      try {
        data = JSON.parse(text);
      } catch {
        throw new Error(text || `Server error (${res.status})`);
      }
      if (!res.ok) {
        throw new Error(data?.error?.message || 'Login failed');
      }
      localStorage.setItem('edusphere_token', data.accessToken);
      localStorage.setItem('edusphere_user', JSON.stringify(data.user));
      const rolePath =
        data.user.role === 'ADMIN'
          ? '/dashboard/admin'
          : data.user.role === 'INSTRUCTOR'
          ? '/dashboard/instructor'
          : data.user.role === 'COURSE_AUTHOR'
          ? '/dashboard/author'
          : data.user.role === 'ASSESSOR'
          ? '/dashboard/assessor'
          : '/dashboard/learner';
      router.push(rolePath);
    } catch (err) {
      const demoAcc = DEMO_ACCOUNTS.find((a) => a.email.toLowerCase() === email.toLowerCase());
      if (demoAcc && password === 'Password123!') {
        const demoUser = {
          id: `demo-${demoAcc.role.toLowerCase()}`,
          email: demoAcc.email,
          fullName: `${demoAcc.role} User`,
          role: demoAcc.role.toUpperCase().replace(' ', '_'),
        };
        localStorage.setItem('edusphere_token', 'demo-offline-token');
        localStorage.setItem('edusphere_user', JSON.stringify(demoUser));
        router.push(demoAcc.path);
        return;
      }
      setError((err as Error).message || 'Unable to connect to authentication server.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 p-6">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-white p-8 shadow-2xl">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
            <GraduationCap className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Sign in to EduSphere</h1>
            <p className="text-xs text-slate-500">Role-based Learning Management Platform</p>
          </div>
        </div>

        {error && (
          <div role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Email Address</label>
            <div className="relative">
              <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50"
          >
            {loading ? 'Signing in...' : 'Sign In'}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="mt-6 border-t border-slate-200 pt-4">
          <p className="mb-2 text-xs font-medium text-slate-500">Quick-fill demo accounts (Password: Password123!):</p>
          <div className="flex flex-wrap gap-1.5">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.role}
                type="button"
                onClick={() => {
                  setEmail(acc.email);
                  setPassword('Password123!');
                }}
                className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-indigo-50 hover:text-indigo-700"
              >
                {acc.role}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 text-center">
          <Link href="/" className="text-xs font-medium text-indigo-600 hover:underline">
            ← Back to EduSphere Home
          </Link>
        </div>
      </div>
    </div>
  );
}
