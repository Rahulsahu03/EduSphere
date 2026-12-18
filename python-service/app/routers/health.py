from fastapi import APIRouter

router = APIRouter()


@router.get("/health")
async def health():
    return {"status": "ok", "service": "edusphere-python-service"}


@router.get("/ready")
async def ready():
    return {"status": "ready", "ai_provider": "mock-deterministic"}
