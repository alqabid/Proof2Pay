"""Independent AI Inference Microservice for Proof2Pay Africa."""
from fastapi import FastAPI
from pydantic import BaseModel

app = FastAPI(title="Proof2Pay AI Inference Service", version="0.1.0")


class InferenceRequest(BaseModel):
    description: str
    country: str = "Ghana"


@app.get("/health")
def health():
    return {"status": "ok", "model_loaded": "baseline-structured-engine"}


@app.post("/v1/generate-project")
def generate_project(req: InferenceRequest):
    return {
        "business_type": "African SME",
        "identified_problem": "Need for structured digital presence and customer reach",
        "business_objective": "Convert business need into clear deliverables",
        "project_title": "SME Digital Presence & Customer Growth Project",
        "project_overview": f"Structured brief for {req.country}: {req.description[:140]}",
        "recommended_services": [
            {"service": "Website Development", "reason": "Establish a reliable online presence"},
            {"service": "Digital Marketing", "reason": "Reach and convert target customers"},
        ],
        "required_skills": ["React", "Responsive Web Design", "Digital Marketing"],
        "suggested_deliverables": ["Responsive business website", "30-day growth plan"],
        "missing_information": ["Do you already have a logo or product photos?"],
        "project_ready": False,
    }
