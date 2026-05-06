#!/bin/sh
set -e

echo "Ensuring upload directories exist..."
mkdir -p /app/uploads/audio /app/uploads/images

echo "Running database migrations..."
alembic upgrade head

echo "Migrations completed successfully"
echo "Starting application..."

exec "$@"