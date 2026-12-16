from fastapi import APIRouter

from app.api.v1.endpoints import ai, auth, communications, hiring, payments, projects, storage, users, workflow

api_router = APIRouter()
api_router.include_router(auth.router)
api_router.include_router(users.router)
api_router.include_router(projects.router)
api_router.include_router(ai.router)
api_router.include_router(workflow.router)
api_router.include_router(payments.router)
api_router.include_router(communications.router)
api_router.include_router(hiring.router)
api_router.include_router(storage.router)
