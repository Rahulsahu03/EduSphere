# EduSphere — Learning Management, Course Authoring & Assessment Platform

EduSphere is a full-stack, multi-role Learning Management System built with **Next.js (App Router)**, **Express.js + TypeScript**, **PostgreSQL + Prisma**, **Redis + BullMQ**, and **Python FastAPI**.

## Architecture

- **Frontend (`frontend/`)**: Next.js 15 App Router, TypeScript, Tailwind CSS, TanStack Query, role-based dashboards (`Learner`, `Instructor`, `Course Author`, `Assessor`, `Admin`), and Contextual AI Learning Assistant.
- **Backend API (`backend/`)**: Express.js REST API (`/api/v1/*`), JWT access/refresh rotation, RBAC & ownership enforcement, sequential lesson unlocking, assessment attempt limits, rubric grading, certificate eligibility, and provider-agnostic AI gateway.
- **Python Service (`python-service/`)**: FastAPI service for deterministic MCQ grading, rubric aggregation, CSV roster import, cohort at-risk analytics, grounded RAG retrieval, and stateful human-in-the-loop agentic workflows.
- **Infrastructure**: PostgreSQL (`pgvector/pgvector:pg16`), Redis 7, Docker Compose, and GitHub Actions CI/CD.

## Quick Start

### 1. Environment Setup
```bash
cp .env.example .env
```

### 2. Run with Docker Compose
```bash
docker compose up --build
```
- Frontend: `http://localhost:3000`
- Backend API: `http://localhost:4000/health`
- Python FastAPI: `http://localhost:8000/docs`

### 3. Run Automated Tests
```bash
# Python FastAPI suite
cd python-service && python -m pytest -v

# Backend Express suite
cd backend && npm test
```

## Mocked / Sandbox Integrations
- **AI Provider**: `AI_PROVIDER=mock` provides deterministic responses for tests and local demos without external API keys.
- **Video Streaming**: `VIDEO_PROVIDER_MODE=mock` issues HMAC-signed sandbox stream URLs.
- **Payment & Email/Calendar**: Sandbox endpoints with HMAC webhook verification (`/api/v1/integrations/payments/webhook`).
