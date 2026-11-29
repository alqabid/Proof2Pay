# Proof2Pay Africa — Backend & AI Workspaces

## 1. Backend API (`backend/`)
- **Stack:** FastAPI, SQLAlchemy 2.0, Alembic, PostgreSQL (`pgvector`), Pydantic, JWT, Redis/Celery.
- **Run locally:**
  ```bash
  cd backend
  pip install -r requirements.txt
  uvicorn app.main:app --reload --port 8000
  ```
- **Run tests:**
  ```bash
  cd backend
  pytest -v
  ```
- **OpenAPI Docs:** `http://localhost:8000/docs`

## 2. Independent AI Workspace (`ai/`)
- **Validate dataset:** `python ai/datasets/validate_dataset.py`
- **Clean & split:** `python ai/preprocessing/clean_and_split.py`
- **Run standalone inference server:** `uvicorn ai.inference.server:app --port 8001`
