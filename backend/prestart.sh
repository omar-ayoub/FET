#!/bin/sh
set -e

echo "Running database migrations..."
alembic upgrade head

echo "Migrations completed successfully"
echo "Starting application..."

exec "$@"
