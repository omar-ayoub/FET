FROM python:3.12-slim

WORKDIR /app

ENV PYTHONPATH=/app

RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && \
    rm -rf /var/lib/apt/lists/*

COPY requirements.txt requirements-dev.txt ./
RUN pip install --no-cache-dir -r requirements.txt -r requirements-dev.txt

COPY app ./app
COPY alembic ./alembic
COPY alembic.ini .
COPY prestart.sh .
RUN sed -i 's/\r$//' prestart.sh
COPY tests ./tests
COPY pyproject.toml .

RUN chmod +x prestart.sh && \
    useradd -m -u 1000 appuser && \
    mkdir -p /app/uploads/audio /app/uploads/images /app/static && \
    chown -R appuser:appuser /app
USER appuser

ENTRYPOINT ["./prestart.sh"]
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
