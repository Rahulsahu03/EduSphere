from typing import List, Dict, Any, Optional
from enum import Enum
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

router = APIRouter()


class AgentState(str, Enum):
    PLANNING = "PLANNING"
    TOOL_EXECUTION = "TOOL_EXECUTION"
    AWAITING_HUMAN_APPROVAL = "AWAITING_HUMAN_APPROVAL"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"


ALLOWED_TOOLS = {
    "get_course_progress": {"type": "READ", "roles": ["LEARNER", "INSTRUCTOR", "ADMIN"]},
    "issue_certificate_proposal": {"type": "WRITE", "roles": ["INSTRUCTOR", "ADMIN"]},
}

CHECKPOINTS: Dict[str, Dict[str, Any]] = {}


class AgentRunRequest(BaseModel):
    workflow_id: str
    user_role: str
    goal: str
    tool_name: str
    idempotency_key: str
    max_steps: int = Field(ge=1, le=5, default=3)


@router.post("/run")
async def run_agent_workflow(payload: AgentRunRequest):
    if payload.idempotency_key in CHECKPOINTS:
        return {"idempotent": True, "checkpoint": CHECKPOINTS[payload.idempotency_key]}

    if payload.tool_name not in ALLOWED_TOOLS:
        raise HTTPException(status_code=403, detail="Tool not in allowlist")

    tool_meta = ALLOWED_TOOLS[payload.tool_name]
    if payload.user_role not in tool_meta["roles"]:
        raise HTTPException(status_code=403, detail="User role not authorized for this tool")

    state = AgentState.PLANNING
    steps: List[str] = [f"Planned goal: {payload.goal}"]

    if tool_meta["type"] == "WRITE":
        state = AgentState.AWAITING_HUMAN_APPROVAL
        steps.append(f"Proposed write tool '{payload.tool_name}'; paused for human approval.")
    else:
        state = AgentState.COMPLETED
        steps.append(f"Executed read-only tool '{payload.tool_name}' successfully.")

    checkpoint = {
        "workflow_id": payload.workflow_id,
        "state": state,
        "steps": steps,
        "approved_by": None,
    }
    CHECKPOINTS[payload.idempotency_key] = checkpoint
    return {"idempotent": False, "checkpoint": checkpoint}


class ApproveRequest(BaseModel):
    idempotency_key: str
    approver_id: str
    approved: bool


@router.post("/approve")
async def approve_agent_action(payload: ApproveRequest):
    cp = CHECKPOINTS.get(payload.idempotency_key)
    if not cp:
        raise HTTPException(status_code=404, detail="Checkpoint not found")
    if cp["state"] != AgentState.AWAITING_HUMAN_APPROVAL:
        raise HTTPException(status_code=400, detail="Workflow is not awaiting approval")

    cp["approved_by"] = payload.approver_id
    cp["state"] = AgentState.COMPLETED if payload.approved else AgentState.FAILED
    cp["steps"].append(
        f"Human decision by {payload.approver_id}: {'APPROVED' if payload.approved else 'REJECTED'}"
    )
    return {"checkpoint": cp}
