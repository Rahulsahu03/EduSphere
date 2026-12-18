'use client';

import React, { useState } from 'react';
import { Search, Clock, CheckCircle2 } from 'lucide-react';
import { DashboardShell } from '@/components/DashboardShell';

const SAMPLE_COURSES = [
  {
    id: 'c1',
    title: 'Full-Stack TypeScript & Distributed Systems',
    instructor: 'Dr. Maya Instructor',
    duration: '6h 30m',
    level: 'Intermediate',
    price: 'Free',
    description: 'Master TypeScript, Express.js, PostgreSQL transactions, and FastAPI microservices.',
  },
  {
    id: 'c2',
    title: 'AI Engineering & Grounded RAG Pipelines',
    instructor: 'Sam Author',
    duration: '4h 45m',
    level: 'Advanced',
    price: '$49',
    description: 'Build tenant-aware vector retrieval, prompt versioning, and human-in-the-loop agents.',
  },
  {
    id: 'c3',
    title: 'Cloud-Native DevOps & Incident Response',
    instructor: 'Alex Admin',
    duration: '5h 15m',
    level: 'Intermediate',
    price: 'Free',
    description: 'Containerize full-stack apps with Docker Compose, GitHub Actions CI/CD, and RCA.',
  },
];

export default function CatalogPage() {
  const [search, setSearch] = useState('');
  const [enrolledIds, setEnrolledIds] = useState<string[]>([]);

  const filtered = SAMPLE_COURSES.filter(
    (c) =>
      c.title.toLowerCase().includes(search.toLowerCase()) ||
      c.description.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <DashboardShell
      title="Course Catalog"
      subtitle="Explore published courses. Prerequisites and enrollment rules are enforced server-side."
    >
      <div className="mb-6 flex items-center gap-3">
        <div className="relative max-w-md flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search courses..."
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-4 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((course) => {
          const isEnrolled = enrolledIds.includes(course.id);
          return (
            <div key={course.id} className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div>
                <div className="mb-3 flex items-center justify-between text-xs">
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 font-medium text-indigo-700">
                    {course.level}
                  </span>
                  <span className="font-semibold text-slate-700">{course.price}</span>
                </div>
                <h2 className="text-lg font-semibold text-slate-900">{course.title}</h2>
                <p className="mt-2 text-sm text-slate-600">{course.description}</p>
              </div>

              <div className="mt-6 border-t border-slate-100 pt-4">
                <div className="mb-4 flex items-center justify-between text-xs text-slate-500">
                  <span>By {course.instructor}</span>
                  <span className="flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" />
                    {course.duration}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setEnrolledIds((prev) => [...prev, course.id])}
                  disabled={isEnrolled}
                  className={`flex w-full items-center justify-center gap-2 rounded-xl py-2 text-sm font-semibold transition ${
                    isEnrolled
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-indigo-600 text-white hover:bg-indigo-700'
                  }`}
                >
                  {isEnrolled ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      Enrolled
                    </>
                  ) : (
                    'Enroll Now'
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </DashboardShell>
  );
}
