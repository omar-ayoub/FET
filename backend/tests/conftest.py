"""
Pytest configuration and fixtures for backend tests.

This module provides async fixtures for database sessions, HTTP clients,
and test configuration. All tests use pytest-asyncio with auto mode.
"""

import asyncio
import os
from typing import AsyncGenerator, Generator
from unittest.mock import AsyncMock

import httpx
import pytest
import pytest_asyncio
from httpx import ASGITransport
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.main import app
from app.models.base import Base
from app.models.employee import Employee


TEST_DATABASE_URL = os.getenv(
    "TEST_DATABASE_URL",
    "postgresql+psycopg://test:test@localhost:5433/test_db"
)


@pytest_asyncio.fixture(scope="function")
async def test_engine() -> AsyncGenerator:
    """
    Create a test database engine.
    
    Uses the TEST_DATABASE_URL environment variable or defaults to
    postgresql+psycopg://test:test@localhost:5433/test_db
    
    The engine is created fresh for each test function and disposed
    after the test completes.
    """
    engine = create_async_engine(
        TEST_DATABASE_URL,
        echo=False,
        pool_pre_ping=True,
    )
    
    yield engine
    
    await engine.dispose()


@pytest_asyncio.fixture(scope="function")
async def test_session_factory(test_engine) -> async_sessionmaker:
    """
    Create a test session factory.
    
    Returns an async_sessionmaker configured with the test engine.
    Sessions created from this factory use expire_on_commit=False
    to prevent lazy-load issues in async context.
    """
    return async_sessionmaker(
        test_engine,
        class_=AsyncSession,
        expire_on_commit=False,
    )


@pytest_asyncio.fixture(scope="function")
async def db_session(test_session_factory) -> AsyncGenerator[AsyncSession, None]:
    """
    Create a test database session.
    
    Provides a clean AsyncSession for each test. The session is
    automatically rolled back after the test to ensure test
    isolation.
    """
    async with test_session_factory() as session:
        yield session
        
        await session.rollback()


@pytest_asyncio.fixture(scope="function")
async def clean_db(test_engine) -> AsyncGenerator[None, None]:
    """
    Clean the database before and after tests.
    
    Drops all tables, runs migrations, and then drops tables again
    after the test completes. This ensures each test starts with
    a clean database state.
    """
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)
    
    yield
    
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)


@pytest_asyncio.fixture(scope="function")
async def migrated_db(test_engine, clean_db) -> AsyncGenerator[None, None]:
    """
    Create all tables for tests.
    
    Runs after clean_db to create all tables using SQLAlchemy's
    metadata.create_all. This is an alternative to running actual
    Alembic migrations for unit tests.
    """
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    
    yield


@pytest.fixture
def override_settings():
    """
    Override settings for tests.
    
    Returns a fixture that can be used to temporarily override
    environment variables or settings values for a specific test.
    
    Usage:
        def test_something(override_settings):
            os.environ["PILLARS_DATABASE_URL"] = "test_url"
            # ... test code ...
    """
    original_env = dict(os.environ)
    
    yield
    
    os.environ.clear()
    os.environ.update(original_env)


@pytest_asyncio.fixture(scope="function")
async def async_client(migrated_db, test_session_factory) -> AsyncGenerator[httpx.AsyncClient, None]:
    """
    Create an async HTTP client for testing FastAPI endpoints.

    Uses httpx.AsyncClient with ASGITransport to test the FastAPI
    app directly without starting a server. The database is migrated
    before the client is created.

    The app's get_db dependency is overridden to use the test DB so that
    data seeded in db_session fixtures is visible to endpoint handlers.

    Usage:
        async def test_health_endpoint(async_client):
            response = await async_client.get("/health")
            assert response.status_code == 200
    """
    from app.database import get_db

    async def override_get_db():
        async with test_session_factory() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db
    transport = ASGITransport(app=app)

    async with httpx.AsyncClient(
        transport=transport,
        base_url="http://test"
    ) as client:
        yield client

    app.dependency_overrides.clear()


@pytest_asyncio.fixture(autouse=True)
async def reset_rate_limiter():
    """Reset slowapi in-memory rate limit counters between tests for isolation."""
    yield
    from app.dependencies.rate_limit import limiter
    if hasattr(limiter, "_storage") and hasattr(limiter._storage, "reset"):
        limiter._storage.reset()


@pytest_asyncio.fixture(scope="function")
async def seeded_employee(db_session) -> Employee:
    """Create a minimal employee row for tests that need a valid FK target."""
    emp = Employee(name="Test Employee")
    db_session.add(emp)
    await db_session.commit()
    await db_session.refresh(emp)
    return emp


@pytest.fixture
def mock_health_service():
    """
    Mock the HealthService for unit tests.
    
    Returns a mock object that can be configured to return specific
    values for health check methods.
    
    Usage:
        def test_health_service(mock_health_service):
            mock_health_service.check_db.return_value = True
            # ... test code ...
    """
    return AsyncMock()
