from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_health_and_ready():
    assert client.get("/health").status_code == 200
    assert client.get("/ready").status_code == 200


def test_mcq_grading_success_and_failure():
    resp = client.post(
        "/api/v1/grading/mcq",
        json={
            "questions": [
                {"id": "q1", "correct_index": 1, "points": 2},
                {"id": "q2", "correct_index": 0, "points": 2},
            ],
            "answers": {"q1": 1, "q2": 2},
            "passing_score": 70,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["score_percent"] == 50.0
    assert data["passed"] is False

    bad = client.post("/api/v1/grading/mcq", json={"questions": [], "answers": {}})
    assert bad.status_code == 400


def test_rubric_aggregation():
    resp = client.post(
        "/api/v1/grading/rubric/aggregate",
        json={
            "items": [
                {"criterion": "Architecture", "max_points": 50, "awarded_points": 45},
                {"criterion": "Tests", "max_points": 50, "awarded_points": 40},
            ]
        },
    )
    assert resp.status_code == 200
    assert resp.json()["percentage"] == 85.0

    bad = client.post(
        "/api/v1/grading/rubric/aggregate",
        json={"items": [{"criterion": "Architecture", "max_points": 10, "awarded_points": 20}]},
    )
    assert bad.status_code == 400


def test_csv_import_with_malformed_rows():
    csv_data = "email,full_name,role\nalice@example.com,Alice,LEARNER\nbad-email,Bob,LEARNER\n"
    resp = client.post("/api/v1/grading/csv/import", files={"file": ("roster.csv", csv_data, "text/csv")})
    assert resp.status_code == 200
    data = resp.json()
    assert data["imported_count"] == 1
    assert data["error_count"] == 1


def test_cohort_analytics_at_risk():
    resp = client.post(
        "/api/v1/analytics/cohort",
        json={
            "course_id": "c1",
            "learners": [
                {"user_id": "u1", "lessons_completed": 1, "total_lessons": 10, "avg_assessment_score": 50, "days_since_last_activity": 10},
                {"user_id": "u2", "lessons_completed": 9, "total_lessons": 10, "avg_assessment_score": 92, "days_since_last_activity": 1},
            ],
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["total_learners"] == 2
    assert len(data["at_risk_learners"]) == 1
    assert data["at_risk_learners"][0]["user_id"] == "u1"


def test_ai_retrieval_tenant_and_role_isolation():
    client.post(
        "/api/v1/ai/ingest",
        json={
            "doc_id": "doc-admin",
            "tenant_id": "t1",
            "title": "Admin Policy",
            "content": "Internal admin grading policy",
            "access_roles": ["ADMIN"],
            "deleted": False,
        },
    )
    resp = client.post(
        "/api/v1/ai/retrieve",
        json={"query": "grading policy", "tenant_id": "t1", "user_role": "LEARNER"},
    )
    assert resp.status_code == 200
    assert len(resp.json()["results"]) == 0


def test_agent_workflow_approval_and_idempotency():
    r1 = client.post(
        "/api/v1/agent/run",
        json={
            "workflow_id": "wf-1",
            "user_role": "INSTRUCTOR",
            "goal": "Issue certificate",
            "tool_name": "issue_certificate_proposal",
            "idempotency_key": "idem-100",
        },
    )
    assert r1.status_code == 200
    assert r1.json()["checkpoint"]["state"] == "AWAITING_HUMAN_APPROVAL"

    # Idempotent retry
    r2 = client.post(
        "/api/v1/agent/run",
        json={
            "workflow_id": "wf-1",
            "user_role": "INSTRUCTOR",
            "goal": "Issue certificate",
            "tool_name": "issue_certificate_proposal",
            "idempotency_key": "idem-100",
        },
    )
    assert r2.json()["idempotent"] is True

    # Human approval
    r3 = client.post(
        "/api/v1/agent/approve",
        json={"idempotency_key": "idem-100", "approver_id": "admin-1", "approved": True},
    )
    assert r3.status_code == 200
    assert r3.json()["checkpoint"]["state"] == "COMPLETED"
