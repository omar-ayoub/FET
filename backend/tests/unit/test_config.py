"""
Unit tests for application configuration validation.

Tests environment variable validation, default values, and field validators
in the Settings class (SC-007).
"""

import os
from unittest.mock import patch

import pytest
from pydantic import ValidationError

from app.config import Settings


class TestConfigValidation:
    """Test configuration validation scenarios."""

    def test_missing_database_url_raises_validation_error(self):
        """
        Test that missing PILLARS_DATABASE_URL raises ValidationError.
        
        When the required DATABASE_URL environment variable is not set,
        Settings instantiation should fail with a clear error message.
        """
        with patch.dict(os.environ, {}, clear=True):
            with pytest.raises(ValidationError) as exc_info:
                Settings()
            
            errors = exc_info.value.errors()
            database_url_errors = [
                e for e in errors if e["loc"] == ("database_url",)
            ]
            
            assert len(database_url_errors) > 0
            assert "field required" in str(database_url_errors[0]["msg"]).lower()

    def test_missing_secret_key_raises_validation_error(self):
        """
        Test that missing PILLARS_SECRET_KEY raises ValidationError.
        
        When the required SECRET_KEY environment variable is not set,
        Settings instantiation should fail with a clear error message.
        """
        with patch.dict(os.environ, {"PILLARS_DATABASE_URL": "test://db"}, clear=True):
            with pytest.raises(ValidationError) as exc_info:
                Settings()
            
            errors = exc_info.value.errors()
            secret_key_errors = [
                e for e in errors if e["loc"] == ("secret_key",)
            ]
            
            assert len(secret_key_errors) > 0
            assert "field required" in str(secret_key_errors[0]["msg"]).lower()

    def test_default_values_applied(self):
        """
        Test that default values are applied for optional fields.
        
        Optional configuration fields should use their default values
        when not explicitly set in environment variables.
        """
        with patch.dict(
            os.environ,
            {
                "PILLARS_DATABASE_URL": "postgresql+psycopg://user:pass@localhost/db",
                "PILLARS_SECRET_KEY": "test-secret-key",
                "PILLARS_OPENAI_API_KEY": "sk-test",
            },
            clear=True,
        ):
            settings = Settings()

            assert settings.db_pool_size == 5
            assert settings.db_max_overflow == 15
            assert settings.log_level == "INFO"
            assert settings.app_version == "0.1.0"
            assert settings.environment == "development"

    def test_db_pool_size_zero_fails_validation(self):
        """
        Test that DB_POOL_SIZE=0 fails validation.
        
        Pool size must be greater than 0. A value of 0 or negative
        should raise a ValueError with a clear message.
        """
        with patch.dict(
            os.environ,
            {
                "PILLARS_DATABASE_URL": "postgresql+psycopg://user:pass@localhost/db",
                "PILLARS_SECRET_KEY": "test-secret-key",
                "PILLARS_DB_POOL_SIZE": "0",
            },
            clear=True,
        ):
            with pytest.raises(ValidationError) as exc_info:
                Settings()
            
            errors = exc_info.value.errors()
            pool_size_errors = [
                e for e in errors if e["loc"] == ("db_pool_size",)
            ]
            
            assert len(pool_size_errors) > 0
            assert "greater than 0" in str(pool_size_errors[0]["msg"]).lower()

    def test_db_pool_size_negative_fails_validation(self):
        """
        Test that negative DB_POOL_SIZE fails validation.
        
        Pool size must be greater than 0. Negative values should
        raise a ValueError with a clear message.
        """
        with patch.dict(
            os.environ,
            {
                "PILLARS_DATABASE_URL": "postgresql+psycopg://user:pass@localhost/db",
                "PILLARS_SECRET_KEY": "test-secret-key",
                "PILLARS_DB_POOL_SIZE": "-5",
            },
            clear=True,
        ):
            with pytest.raises(ValidationError) as exc_info:
                Settings()
            
            errors = exc_info.value.errors()
            pool_size_errors = [
                e for e in errors if e["loc"] == ("db_pool_size",)
            ]
            
            assert len(pool_size_errors) > 0
            assert "greater than 0" in str(pool_size_errors[0]["msg"]).lower()

    def test_db_max_overflow_negative_fails_validation(self):
        """
        Test that negative DB_MAX_OVERFLOW fails validation.
        
        Max overflow must be non-negative (>= 0). Negative values
        should raise a ValueError with a clear message.
        """
        with patch.dict(
            os.environ,
            {
                "PILLARS_DATABASE_URL": "postgresql+psycopg://user:pass@localhost/db",
                "PILLARS_SECRET_KEY": "test-secret-key",
                "PILLARS_DB_MAX_OVERFLOW": "-10",
            },
            clear=True,
        ):
            with pytest.raises(ValidationError) as exc_info:
                Settings()
            
            errors = exc_info.value.errors()
            overflow_errors = [
                e for e in errors if e["loc"] == ("db_max_overflow",)
            ]
            
            assert len(overflow_errors) > 0
            assert "non-negative" in str(overflow_errors[0]["msg"]).lower()

    def test_valid_config_instantiation_succeeds(self):
        """
        Test that valid configuration instantiates successfully.
        
        When all required environment variables are set and optional
        variables are valid, Settings should be created without errors.
        """
        with patch.dict(
            os.environ,
            {
                "PILLARS_DATABASE_URL": "postgresql+psycopg://user:pass@localhost/db",
                "PILLARS_SECRET_KEY": "test-secret-key",
                "PILLARS_OPENAI_API_KEY": "sk-test",
                "PILLARS_DB_POOL_SIZE": "10",
                "PILLARS_DB_MAX_OVERFLOW": "20",
                "PILLARS_LOG_LEVEL": "DEBUG",
                "PILLARS_APP_VERSION": "1.0.0",
                "PILLARS_ENVIRONMENT": "staging",
            },
            clear=True,
        ):
            settings = Settings()
            
            assert settings.database_url == "postgresql+psycopg://user:pass@localhost/db"
            assert settings.secret_key == "test-secret-key"
            assert settings.db_pool_size == 10
            assert settings.db_max_overflow == 20
            assert settings.log_level == "DEBUG"
            assert settings.app_version == "1.0.0"
            assert settings.environment == "staging"

    def test_case_insensitive_environment_variables(self):
        """
        Test that environment variables are case-insensitive.
        
        Settings should read environment variables regardless of case
        when case_sensitive=False is configured.
        """
        with patch.dict(
            os.environ,
            {
                "pillars_database_url": "postgresql+psycopg://user:pass@localhost/db",
                "pillars_secret_key": "test-secret-key",
                "pillars_openai_api_key": "sk-test",
            },
            clear=True,
        ):
            settings = Settings()

            assert settings.database_url == "postgresql+psycopg://user:pass@localhost/db"
            assert settings.secret_key == "test-secret-key"

    def test_is_production_property_returns_true_for_production(self):
        """
        Test that is_production returns True for production environment.
        
        When ENVIRONMENT is set to "production" (case-insensitive),
        the is_production property should return True.
        """
        with patch.dict(
            os.environ,
            {
                "PILLARS_DATABASE_URL": "postgresql+psycopg://user:pass@localhost/db",
                "PILLARS_SECRET_KEY": "test-secret-key",
                "PILLARS_OPENAI_API_KEY": "sk-test",
                "PILLARS_ENVIRONMENT": "production",
            },
            clear=True,
        ):
            settings = Settings()
            
            assert settings.is_production is True

    def test_is_production_property_returns_false_for_non_production(self):
        """
        Test that is_production returns False for non-production environments.
        
        When ENVIRONMENT is set to anything other than "production",
        the is_production property should return False.
        """
        test_envs = ["development", "staging", "test", "PRODUCTION-1"]
        
        for env in test_envs:
            with patch.dict(
                os.environ,
                {
                    "PILLARS_DATABASE_URL": "postgresql+psycopg://user:pass@localhost/db",
                    "PILLARS_SECRET_KEY": "test-secret-key",
                    "PILLARS_OPENAI_API_KEY": "sk-test",
                    "PILLARS_ENVIRONMENT": env,
                },
                clear=True,
            ):
                settings = Settings()
                
                if env.lower() == "production":
                    assert settings.is_production is True
                else:
                    assert settings.is_production is False

    def test_extra_environment_variables_ignored(self):
        """
        Test that extra environment variables are ignored.
        
        When extra="ignore" is configured, unknown environment variables
        should not cause validation errors.
        """
        with patch.dict(
            os.environ,
            {
                "PILLARS_DATABASE_URL": "postgresql+psycopg://user:pass@localhost/db",
                "PILLARS_SECRET_KEY": "test-secret-key",
                "PILLARS_OPENAI_API_KEY": "sk-test",
                "PILLARS_UNKNOWN_VARIABLE": "should-be-ignored",
                "PILLARS_ANOTHER_UNKNOWN": "also-ignored",
            },
            clear=True,
        ):
            settings = Settings()
            
            assert hasattr(settings, "database_url")
            assert not hasattr(settings, "unknown_variable")
            assert not hasattr(settings, "another_unknown")
