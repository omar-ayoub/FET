"""Admin router group — all endpoints require admin authentication."""

from fastapi import APIRouter

from app.routers.admin import (
    auth,
    config,
    corrections,
    employees,
    expenses,
    glossary,
    integration_keys,
    security,
    system,
    usage,
)

router = APIRouter(prefix="/admin", tags=["admin"])

router.include_router(auth.router)
router.include_router(employees.router)
router.include_router(config.router)
router.include_router(usage.router)
router.include_router(expenses.router)
router.include_router(glossary.router)
router.include_router(corrections.router)
router.include_router(security.router)
router.include_router(system.router)
router.include_router(integration_keys.router)
