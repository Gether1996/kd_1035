FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    SQLITE_PATH=/app/data/db.sqlite3 \
    MEDIA_ROOT=/app/media

WORKDIR /app

RUN useradd --create-home --uid 1000 app

COPY requirements.txt .
RUN pip install -r requirements.txt

COPY . .
# the kingdom's pack (instances/<id>/site.json) is mounted at run time (compose: ./instances → /instances); collectstatic
# needs none of it, KD_BUILD_ONLY lets settings start without it
RUN DJANGO_SECRET_KEY=build-only KD_BUILD_ONLY=1 python manage.py collectstatic --noinput \
    && mkdir -p /app/data /app/media \
    && chown -R app:app /app/data /app/media

USER app
EXPOSE 8000

ENTRYPOINT ["sh", "/app/entrypoint.sh"]
CMD ["gunicorn", "config.wsgi:application", "--bind", "0.0.0.0:8000", "--workers", "3", "--access-logfile", "-"]
