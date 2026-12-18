import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'EduSphere | Learning Management & Assessment Platform',
  description: 'Modern EdTech LMS with role-based dashboards, sequential learning, and grounded AI assistance.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
