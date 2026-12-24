from pathlib import Path

import environ

from .site import load_instance

BASE_DIR = Path(__file__).resolve().parent.parent

env = environ.Env()
# Outside Docker the repo-level .env is read directly; in Docker it comes via env_file.
if (BASE_DIR.parent / '.env').exists():
    env.read_env(BASE_DIR.parent / '.env')

DEBUG = env.bool('DJANGO_DEBUG', default=False)
SECRET_KEY = env('DJANGO_SECRET_KEY', default='dev-insecure-key') if DEBUG else env('DJANGO_SECRET_KEY')
ALLOWED_HOSTS = env.list('DJANGO_ALLOWED_HOSTS', default=['localhost', '127.0.0.1'])
CSRF_TRUSTED_ORIGINS = env.list('DJANGO_CSRF_TRUSTED_ORIGINS', default=[])

INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'whitenoise.runserver_nostatic',
    'django.contrib.staticfiles',
    'rest_framework',
    'kingdom',
    'guides',
    'accounts',
]

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    # admin rights only for the admins named in .env, whatever the database says (accounts/guard.py)
    'accounts.guard.SuperuserGuard',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
    'config.middleware.api_noindex',
]

ROOT_URLCONF = 'config.urls'
WSGI_APPLICATION = 'config.wsgi.application'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        # admin/index.html adds the overview panel (kingdom/overview.py) – no app overrides admin templates
        'DIRS': [BASE_DIR / 'templates'],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

# --- Database: a single SQLite file (kept in a Docker volume on the server) ---
SQLITE_PATH = Path(env('SQLITE_PATH', default=str(BASE_DIR / 'data' / 'db.sqlite3')))
SQLITE_PATH.parent.mkdir(parents=True, exist_ok=True)
DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.sqlite3',
        'NAME': SQLITE_PATH,
        'OPTIONS': {
            'transaction_mode': 'IMMEDIATE',
            'init_command': 'PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL;',
        },
    }
}
DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

# Database snapshot synced between dev machines through git (.githooks/dbsync.sh). Not part of the
# production image (.dockerignore); the base file says which snapshot this database was last synced with.
SNAPSHOT_PATH = BASE_DIR / 'snapshot' / 'db.sqlite3'
SNAPSHOT_BASE_PATH = SQLITE_PATH.parent / 'snapshot_base'
# heartbeat of the worker for the admin overview – a file, not a DB row, so the snapshot stays unchanged
WORKER_STATUS_PATH = SQLITE_PATH.parent / 'worker_status.json'
# the players' old private screenshots (none uploaded since 12. 10. 2026, the daily sweep empties it – private_images.py): next to the database, never under
# MEDIA_ROOT (nginx serves /uploads/ to anyone); fixed on purpose, no env variable that could point it elsewhere
PRIVATE_MEDIA_ROOT = SQLITE_PATH.parent / 'private'

AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator'},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]

# The kingdom of this deployment (KD_INSTANCE → instances/<id>/site.json, config/site.py): number, names, languages,
# time zone. The Django admin stays Slovak on every website (Gether 19. 12. 2026).
INSTANCE = load_instance(BASE_DIR)
LANGUAGE_CODE = 'sk'
TIME_ZONE = INSTANCE['timeZone']
USE_I18N = True
USE_TZ = True

# --- Static & uploaded files ---
# /media/ is taken by the Angular build output, uploads live under /uploads/.
STATIC_URL = '/static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'
# portraits and icons (addresses without a hash) stay a day in the browser, like /img/ in nginx – the default 60 s made
# every visit ask for each of them again
WHITENOISE_MAX_AGE = 0 if DEBUG else 86400
MEDIA_URL = '/uploads/'
MEDIA_ROOT = Path(env('MEDIA_ROOT', default=str(BASE_DIR / 'media')))
STORAGES = {
    'default': {'BACKEND': 'django.core.files.storage.FileSystemStorage'},
    'staticfiles': {'BACKEND': 'whitenoise.storage.CompressedManifestStaticFilesStorage'},
}

REST_FRAMEWORK = {
    'DEFAULT_RENDERER_CLASSES': ['rest_framework.renderers.JSONRenderer']
    + (['rest_framework.renderers.BrowsableAPIRenderer'] if DEBUG else []),
    'DEFAULT_PARSER_CLASSES': [
        'config.parsers.SafeJSONParser',
        'rest_framework.parsers.FormParser',
        'rest_framework.parsers.MultiPartParser',
    ],
    'DEFAULT_PERMISSION_CLASSES': ['rest_framework.permissions.AllowAny'],
    # the site's own session (Discord sign-in) with CSRF checks; no Basic auth
    'DEFAULT_AUTHENTICATION_CLASSES': ['rest_framework.authentication.SessionAuthentication'],
    # proxies in front of Django (nginx + the HTTPS proxy on the server): throttles take the client IP from that
    # position in X-Forwarded-For, so a header sent by the client itself cannot pick a fresh throttle key
    'NUM_PROXIES': env.int('DJANGO_NUM_PROXIES', default=1),
}

# Public address of the site, e.g. https://kd1035.sk (used in Discord messages)
SITE_URL = env('SITE_URL', default='').rstrip('/')

# --- Discord event notifications (sent by the worker container) ---
DISCORD_WEBHOOK_URL = env('DISCORD_WEBHOOK_URL', default='')
DISCORD_EVENT_ROLE_ID = env('DISCORD_EVENT_ROLE_ID', default='')
# the channel "sieň slávy": the weekly fort destroyers posted from /hall-of-fame (Gether 7. 11. 2026); empty = no button
DISCORD_HALL_WEBHOOK_URL = env('DISCORD_HALL_WEBHOOK_URL', default='')

# --- Sign in with Discord (accounts app); both empty = login is switched off ---
DISCORD_CLIENT_ID = env('DISCORD_CLIENT_ID', default='')
DISCORD_CLIENT_SECRET = env('DISCORD_CLIENT_SECRET', default='')
# Discord IDs that become superusers when they sign in with Discord (Gether); with SUPERUSER_GUARD only these (and the
# password admin below) have admin rights – removing an ID takes them away at the next request
DISCORD_ADMIN_IDS = env.list('DISCORD_ADMIN_IDS', default=[])
# the password admin of the Django admin (ensure_superuser) – with DISCORD_ADMIN_IDS the only admins the guard lets in
SUPERUSER_USERNAME = env('DJANGO_SUPERUSER_USERNAME', default='')
SUPERUSER_PASSWORD = env('DJANGO_SUPERUSER_PASSWORD', default='')
# admin flags in the database count only in a session that signed in as one of those (Gether 12. 10. 2026); on in
# production, off in development and tests (they switch it on themselves)
SUPERUSER_GUARD = env.bool('SUPERUSER_GUARD', default=not DEBUG)

# --- Personal event reminders (accounts app, sent by the worker as Discord DMs); empty = switched off ---
# bot user of the same Discord application → private messages
DISCORD_BOT_TOKEN = env('DISCORD_BOT_TOKEN', default='')
# the application's public key: Discord signs the clicks on the bot's buttons with it ("Schváliť" in the message
# about a new player, accounts/discord_interactions.py); empty = no buttons, the endpoint answers 404
DISCORD_PUBLIC_KEY = env('DISCORD_PUBLIC_KEY', default='')

# --- Database backups (worker container, folder is bind-mounted to the host) ---
BACKUP_DIR = Path(env('BACKUP_DIR', default=str(BASE_DIR / 'backups')))
BACKUP_INTERVAL_DAYS = env.int('BACKUP_INTERVAL_DAYS', default=7)
BACKUP_KEEP = env.int('BACKUP_KEEP', default=8)

# --- Security (TLS is terminated by the reverse proxy in front of Docker) ---
SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
SESSION_COOKIE_SECURE = env.bool('DJANGO_SECURE_COOKIES', default=not DEBUG)
CSRF_COOKIE_SECURE = SESSION_COOKIE_SECURE
# the redirect back from discord.com must carry the session cookie – never tighten to 'Strict'
SESSION_COOKIE_SAMESITE = 'Lax'
X_FRAME_OPTIONS = 'DENY'

LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,
    'handlers': {'console': {'class': 'logging.StreamHandler'}},
    'root': {'handlers': ['console'], 'level': 'INFO'},
}
