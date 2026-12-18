from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routers import health, grading, analytics, ai_pipeline, agent

app = FastAPI(
    title="EduSphere Python Analytics & AI Service",
    version="1.0.0",
    description="Deterministic grading, CSV ingestion, learning analytics, RAG pipeline, and stateful agentic workflows.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(grading.router, prefix="/api/v1/grading", tags=["Grading & Content Utilities"])
app.include_router(analytics.router, prefix="/api/v1/analytics", tags=["Learning Analytics"])
app.include_router(ai_pipeline.router, prefix="/api/v1/ai", tags=["AI Pipeline & Retrieval"])
app.include_router(agent.router, prefix="/api/v1/agent", tags=["Stateful Agentic Workflow"])
