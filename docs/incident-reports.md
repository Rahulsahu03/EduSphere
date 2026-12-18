# EduSphere Incident Simulation & RCA Reports (Assessment 15)

## 1. Duplicate Assessment Attempts
- **Impact**: Learners could submit concurrent requests to bypass `maxAttempts`.
- **Detection**: `assessment_attempts` count mismatch in audit logs.
- **Root Cause**: Non-atomic check-then-insert without transaction or unique constraint.
- **Resolution**: Wrapped attempt counting and creation in `prisma.$transaction` with `@@unique([assessmentId, userId, attemptNumber])` and `idempotencyKey`.

## 2. Sequential Lesson Unlocking Bypass
- **Impact**: Learners could mark lesson N+1 complete via direct API call.
- **Root Cause**: Client-side-only lock enforcement.
- **Resolution**: Server-side check in `POST /api/v1/progress/lessons/:lessonId/complete` verifying previous lesson completion.

## 3. AI Provider Outage & Prompt Regression
- **Impact**: AI assistant unavailable when external LLM times out.
- **Resolution**: Configured `AI_TIMEOUT_MS`, deterministic mock fallback (`AI_PROVIDER=mock`), and `AI_ENABLED=false` kill-switch preserving all core LMS workflows.
