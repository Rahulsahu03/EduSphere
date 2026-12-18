from typing import List
from fastapi import APIRouter
from pydantic import BaseModel, Field

router = APIRouter()


class LearnerProgressInput(BaseModel):
    user_id: str
    lessons_completed: int = Field(ge=0)
    total_lessons: int = Field(gt=0)
    avg_assessment_score: float = Field(ge=0, le=100)
    days_since_last_activity: int = Field(ge=0)


class CohortAnalyticsRequest(BaseModel):
    course_id: str
    learners: List[LearnerProgressInput]


@router.post("/cohort")
async def cohort_analytics(payload: CohortAnalyticsRequest):
    if not payload.learners:
        return {
            "course_id": payload.course_id,
            "total_learners": 0,
            "avg_completion_percent": 0.0,
            "avg_score": 0.0,
            "at_risk_learners": [],
        }

    completions = [round((l.lessons_completed / l.total_lessons) * 100, 2) for l in payload.learners]
    avg_completion = round(sum(completions) / len(completions), 2)
    avg_score = round(sum(l.avg_assessment_score for l in payload.learners) / len(payload.learners), 2)

    # Transparent rule-based at-risk detection
    at_risk = []
    for l, comp in zip(payload.learners, completions):
        reasons = []
        if comp < 40.0 and l.days_since_last_activity >= 7:
            reasons.append("Low completion (<40%) and inactive >=7 days")
        if l.avg_assessment_score < 60.0:
            reasons.append("Average assessment score below 60%")
        if reasons:
            at_risk.append({"user_id": l.user_id, "completion_percent": comp, "reasons": reasons})

    return {
        "course_id": payload.course_id,
        "total_learners": len(payload.learners),
        "avg_completion_percent": avg_completion,
        "avg_score": avg_score,
        "at_risk_learners": at_risk,
    }
