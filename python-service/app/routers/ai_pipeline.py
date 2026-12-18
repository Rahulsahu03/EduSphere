import hashlib
from typing import List, Dict, Any
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

router = APIRouter()

# In-memory deterministic vector store for local/test usage (mirrors pgvector DocumentChunk)
VECTOR_STORE: Dict[str, Dict[str, Any]] = {}


class IngestDocumentRequest(BaseModel):
    doc_id: str
    tenant_id: str = "default-tenant"
    title: str
    content: str
    access_roles: List[str] = Field(default_factory=lambda: ["LEARNER", "INSTRUCTOR", "ADMIN"])
    deleted: bool = False


def deterministic_embedding(text: str, dim: int = 8) -> List[float]:
    digest = hashlib.sha256(text.encode("utf-8")).digest()
    return [round(b / 255.0, 4) for b in digest[:dim]]


@router.post("/ingest")
async def ingest_document(payload: IngestDocumentRequest):
    if not payload.content.strip():
        raise HTTPException(status_code=400, detail="Document content cannot be empty")
    content_hash = hashlib.sha256(payload.content.encode("utf-8")).hexdigest()
    VECTOR_STORE[payload.doc_id] = {
        "doc_id": payload.doc_id,
        "tenant_id": payload.tenant_id,
        "title": payload.title,
        "content": payload.content.strip(),
        "content_hash": content_hash,
        "embedding": deterministic_embedding(payload.content),
        "access_roles": payload.access_roles,
        "deleted": payload.deleted,
    }
    return {"status": "INGESTED", "doc_id": payload.doc_id, "content_hash": content_hash}


class RetrieveRequest(BaseModel):
    query: str
    tenant_id: str = "default-tenant"
    user_role: str = "LEARNER"
    top_k: int = Field(ge=1, le=10, default=3)


@router.post("/retrieve")
async def retrieve_documents(payload: RetrieveRequest):
    # Enforce tenant isolation, role authorization, and exclude deleted content
    authorized = [
        doc
        for doc in VECTOR_STORE.values()
        if doc["tenant_id"] == payload.tenant_id
        and not doc["deleted"]
        and payload.user_role in doc["access_roles"]
    ]
    q_emb = deterministic_embedding(payload.query)

    def similarity(d_emb: List[float]) -> float:
        return round(sum(a * b for a, b in zip(q_emb, d_emb)), 4)

    ranked = sorted(authorized, key=lambda d: similarity(d["embedding"]), reverse=True)[: payload.top_k]
    return {
        "query": payload.query,
        "results": [
            {"doc_id": d["doc_id"], "title": d["title"], "score": similarity(d["embedding"])}
            for d in ranked
        ],
    }
