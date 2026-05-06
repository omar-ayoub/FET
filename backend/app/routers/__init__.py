"""
Router Layer - HTTP Request Handling

This package contains FastAPI routers that handle HTTP requests and responses.

Architecture:
    Routers (HTTP handling) → Services (business logic) → Repositories (data access)

Responsibilities:
    - FastAPI route decorators (@app.get, @app.post, etc.)
    - Pydantic request/response models for validation
    - Dependency injection (Depends) for services and database sessions
    - HTTP status codes and error responses
    - Input validation via Pydantic schemas

Constraints:
    - Import services and Pydantic schemas only
    - No direct database access or SQLAlchemy imports
    - No business logic beyond request/response handling
    - Services layer is called by routers, not the reverse

Naming Convention:
    - Files: {resource}.py (e.g., health.py, expenses.py, auth.py)
    - Router prefixes: /{resource} (e.g., /health, /expenses, /auth)

Usage:
    All routers are registered in app/main.py via app.include_router().
    Each router injects its corresponding service via FastAPI's Depends().
"""
