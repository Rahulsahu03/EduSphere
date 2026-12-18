import csv
import io
from typing import List, Dict, Any
from fastapi import APIRouter, HTTPException, UploadFile, File
from pydantic import BaseModel, Field

router = APIRouter()


class MCQQuestion(BaseModel):
    id: str
    correct_index: int = Field(ge=0)
    points: float = Field(gt=0, default=1.0)


class MCQGradeRequest(BaseModel):
    questions: List[MCQQuestion]
    answers: Dict[str, int]
    passing_score: float = Field(ge=0, le=100, default=70.0)


class MCQGradeResponse(BaseModel):
    earned_points: float
    total_points: float
    score_percent: float
    passed: bool


@router.post("/mcq", response_model=MCQGradeResponse)
async def grade_mcq(payload: MCQGradeRequest):
    if not payload.questions:
        raise HTTPException(status_code=400, detail="Questions list cannot be empty")
    total_points = sum(q.points for q in payload.questions)
    earned_points = sum(
        q.points for q in payload.questions if payload.answers.get(q.id) == q.correct_index
    )
    score_percent = round((earned_points / total_points) * 100, 2) if total_points > 0 else 0.0
    return MCQGradeResponse(
        earned_points=earned_points,
        total_points=total_points,
        score_percent=score_percent,
        passed=score_percent >= payload.passing_score,
    )


class RubricItem(BaseModel):
    criterion: str
    max_points: float = Field(gt=0)
    awarded_points: float = Field(ge=0)


class RubricAggregateRequest(BaseModel):
    items: List[RubricItem]


@router.post("/rubric/aggregate")
async def aggregate_rubric(payload: RubricAggregateRequest):
    if not payload.items:
        raise HTTPException(status_code=400, detail="Rubric items cannot be empty")
    for item in payload.items:
        if item.awarded_points > item.max_points:
            raise HTTPException(
                status_code=400,
                detail=f"Awarded points exceed max_points for {item.criterion}",
            )
    total_awarded = sum(i.awarded_points for i in payload.items)
    total_max = sum(i.max_points for i in payload.items)
    percentage = round((total_awarded / total_max) * 100, 2) if total_max > 0 else 0.0
    return {"total_awarded": total_awarded, "total_max": total_max, "percentage": percentage}


@router.post("/csv/import")
async def import_csv_roster(file: UploadFile = File(...)):
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded CSV file is empty")
    text = content.decode("utf-8", errors="replace")
    reader = csv.DictReader(io.StringIO(text))
    valid_rows: List[Dict[str, Any]] = []
    errors: List[Dict[str, Any]] = []

    for idx, row in enumerate(reader, start=2):
        email = (row.get("email") or "").strip()
        full_name = (row.get("full_name") or "").strip()
        if not email or "@" not in email or not full_name:
            errors.append({"line": idx, "error": "Missing or invalid email/full_name"})
        else:
            valid_rows.append({"email": email, "full_name": full_name, "role": (row.get("role") or "LEARNER").strip()})

    return {
        "imported_count": len(valid_rows),
        "error_count": len(errors),
        "valid_rows": valid_rows,
        "errors": errors,
    }
