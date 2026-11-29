from pydantic import BaseModel, Field


class RecommendedServiceSchema(BaseModel):
    service: str
    reason: str


class StructuredBusinessOutput(BaseModel):
    business_type: str
    identified_problem: str
    business_objective: str
    recommended_services: list[RecommendedServiceSchema] = Field(min_length=1)
    required_skills: list[str] = Field(min_length=1)
    suggested_deliverables: list[str] = Field(min_length=1)
    missing_information: list[str] = []
    project_ready: bool


class TrainingExample(BaseModel):
    id: str
    country: str
    sector: str
    maturity: str
    input: str = Field(min_length=15)
    output: StructuredBusinessOutput
