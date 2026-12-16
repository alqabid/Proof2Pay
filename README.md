# Proof2Pay Africa

**Proof2Pay Africa** is a Pan-African AI-assisted talent, hiring, and verifiable Proof of Work platform. It connects businesses, startups, and individuals across Africa with skilled contributors, structures scoped project briefs and job vacancies, coordinates milestone delivery, and issues SHA-256 verifiable Proof of Work certificates.

---

## Architecture

```mermaid
flowchart LR
  FE["Frontend (React 19 + TypeScript + Vite)\nVercel"] -->|REST / JSON| API["Backend API (FastAPI + SQLAlchemy 2)\nRender"]
  API --> DB[("PostgreSQL / Supabase")]
  API --> AI["AI Brief & Pricing Service\n(Gemini / OpenAI / Domain Fallback)"]
  API --> PAY["Payment Orchestrator\n(Paystack / Flutterwave Webhooks)"]
```

---

## Repository Layout

```text
proof2pay/
├── .github/workflows/ci.yml   # GitHub Actions CI (pytest, oxlint, tsc, vite build)
├── backend/
│   ├── app/
│   │   ├── api/v1/endpoints/  # Typed FastAPI routers (auth, users, projects, hiring, workflow, payments, ai, communications)
│   │   ├── core/              # Settings, DB engine/pooling, JWT security, RBAC permissions
│   │   ├── middleware/        # Sliding-window rate limiter
│   │   ├── models/            # SQLAlchemy 2.0 declarative models
│   │   ├── schemas/           # Pydantic v2 request/response contracts
│   │   └── services/          # Business logic (AI brief, matching, pricing, Proof of Work, payments)
│   ├── tests/                 # End-to-end, hiring, and concurrency test suites
│   ├── pyproject.toml         # pytest & ruff configuration
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/        # Reusable UI primitives, layout chrome, and domain cards
│   │   ├── contexts/          # Authentication state provider
│   │   ├── layouts/           # Public, Auth, and Role-based Dashboard shells
│   │   ├── pages/             # Route-level views (Landing, Hiring, Opportunities, Workspace, Proof of Work, Verify)
│   │   ├── routes/            # React Router v7 configuration
│   │   ├── services/          # Typed Axios API clients with offline/demo fallback
│   │   └── types/             # Shared TypeScript domain interfaces
│   └── package.json
├── ai/                        # Qwen3-8B LoRA fine-tuning scripts & dataset pipeline
├── logos/                     # Brand assets & showcase banners
└── render.yaml                # Render backend deployment blueprint
```

---

## Local Development

### 1. Backend (FastAPI)

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Run tests:

```bash
cd backend
pytest -q
```

### 2. Frontend (React + TypeScript + Vite)

```bash
cd frontend
npm install
npm run dev
```

Run lint, typecheck, and production build:

```bash
cd frontend
npm run lint
npm run build
```

---

## Key Environment Variables

### Backend (`backend/.env`)
| Variable | Purpose |
| :--- | :--- |
| `DATABASE_URL` | PostgreSQL / Supabase connection URI (defaults to SQLite in local dev) |
| `SECRET_KEY` | JWT signing secret |
| `CORS_ORIGINS` | Allowed frontend origins (JSON array or comma-separated) |
| `GEMINI_API_KEY` / `OPENAI_API_KEY` | Optional live LLM providers for AI Business Brief generation |
| `PAYSTACK_SECRET_KEY` / `PAYSTACK_WEBHOOK_SECRET` | Paystack payment & webhook verification |
| `FLUTTERWAVE_SECRET_KEY` | Flutterwave payment integration |

### Frontend (`frontend/.env`)
| Variable | Purpose |
| :--- | :--- |
| `VITE_API_BASE_URL` | Backend API base URL (e.g. `https://proof2pay-backend.onrender.com/api/v1`) |
| `VITE_USE_MOCK_DATA` | Set to `false` to disable mock fallback and use live API exclusively |
