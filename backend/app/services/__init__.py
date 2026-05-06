"""
Service Layer - Business Logic and Orchestration

This package contains service classes that implement business logic and orchestrate operations.

Architecture:
    Routers (HTTP handling) → Services (business logic) → Repositories (data access)

Responsibilities:
    - Business rule enforcement and validation
    - Orchestration of multi-step operations
    - Error handling and domain-specific exceptions
    - Call repositories for data access
    - Return business objects or DTOs

Constraints:
    - Import repositories and domain models only
    - No HTTP-specific logic (status codes, headers)
    - No FastAPI imports or router concerns
    - No direct database session usage
    - Repositories layer is called by services, not the reverse

Naming Convention:
    - Files: {domain}.py (e.g., health.py, expense_service.py, auth_service.py)
    - Classes: {Domain}Service (e.g., HealthService, ExpenseService)

Usage:
    Services are injected into routers via FastAPI's Depends().
    Each service methods orchestrate repository calls and apply business rules.
"""
