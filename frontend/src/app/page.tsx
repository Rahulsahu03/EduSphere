'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { BookOpen, GraduationCap, PenTool, ShieldCheck, Sparkles, UserCheck, ArrowRight, Lock } from 'lucide-react';
import { DashboardShell } from '@/components/DashboardShell';

interface StoredUser {
  id: string;
  email: string;
  fullName: string;
  role: 'LEARNER' | 'INSTRUCTOR' | 'COURSE_AUTHOR' | 'ASSESSOR' | 'ADMIN';
}

const ROLES = [
  {
    role: 'LEARNER',
    name: 'Learner Dashboard',
    href: '/dashboard/learner',
    desc: 'Enrolled courses, sequential lesson player, assessments, certificates & AI assistant.',
    icon: GraduationCap,
    color: 'bg-indigo-50 text-indigo-600',
  },
  {
    role: 'INSTRUCTOR',
    name: 'Instructor Dashboard',
    href: '/dashboard/instructor',
    desc: 'Course management, student enrollments, and FastAPI cohort at-risk analytics.',
    icon: Sparkles,
    color: 'bg-emerald-50 text-emerald-600',
  },
  {
    role: 'COURSE_AUTHOR',
    name: 'Course Author Dashboard',
    href: '/dashboard/author',
    desc: 'Course builder, topics, lessons, content versioning, and prerequisites.',
    icon: PenTool,
    color: 'bg-amber-50 text-amber-600',
  },
  {
    role: 'ASSESSOR',
    name: 'Assessor Dashboard',
    href: '/dashboard/assessor',
    desc: 'Pending submissions queue, rubric-based grading, feedback, and re-evaluation.',
    icon: UserCheck,
    color: 'bg-purple-50 text-purple-600',
  },
  {
    role: 'ADMIN',
    name: 'Admin Dashboard',
    href: '/dashboard/admin',
    desc: 'User & role management, platform analytics, and immutable audit logs.',
    icon: ShieldCheck,
    color: 'bg-rose-50 text-rose-600',
  },
];

export default function HomePage() {
  const [user, setUser] = useState<StoredUser | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('edusphere_user');
      if (raw) setUser(JSON.parse(raw));
    } catch {
      setUser(null);
    }
  }, []);

  const visibleRoles = user
    ? ROLES.filter((r) => user.role === 'ADMIN' || r.role === user.role)
    : [];

  return (
    <DashboardShell
      title={user ? `Welcome back, ${user.fullName}` : 'Welcome to EduSphere'}
      subtitle={
        user
          ? `Signed in as ${user.role}. Showing features authorized for your role.`
          : 'Enterprise Learning Management, Course Authoring & Assessment Platform'
      }
    >
      <section className="mb-10 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 p-8 text-white shadow-lg">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-2xl">
            <span className="inline-block rounded-full bg-white/20 px-3 py-1 text-xs font-semibold uppercase tracking-wider">
              5-Role RBAC • Sequential Learning • Grounded AI
            </span>
            <h2 className="mt-3 text-2xl font-bold sm:text-3xl">
              Learn, Author, Assess, and Scale with Confidence
            </h2>
            <p className="mt-2 text-sm text-indigo-100">
              Powered by Next.js, Express.js, PostgreSQL, Redis/BullMQ, and Python FastAPI.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/catalog"
              className="flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-indigo-700 shadow-sm transition hover:bg-indigo-50"
            >
              <BookOpen className="h-4 w-4" />
              Browse Catalog
            </Link>
            {!user && (
              <Link
                href="/login"
                className="flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                Sign In
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>
        </div>
      </section>

      {user ? (
        <section>
          <h3 className="mb-4 text-lg font-semibold text-slate-900">Your Authorized Portal</h3>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {visibleRoles.map((role) => {
              const Icon = role.icon;
              return (
                <Link
                  key={role.href}
                  href={role.href}
                  className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md"
                >
                  <div className={`mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl ${role.color}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <h4 className="text-base font-semibold text-slate-900 group-hover:text-indigo-600">
                    {role.name}
                  </h4>
                  <p className="mt-1.5 text-sm text-slate-600">{role.desc}</p>
                </Link>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
            <Lock className="h-6 w-6" />
          </div>
          <h3 className="text-lg font-semibold text-slate-900">Sign in to access your role dashboard</h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
            EduSphere enforces role-based access control. Sign in as a Learner, Instructor, Course Author, Assessor, or Admin to view your workspace.
          </p>
          <Link
            href="/login"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Go to Sign In
            <ArrowRight className="h-4 w-4" />
          </Link>
        </section>
      )}
    </DashboardShell>
  );
}
