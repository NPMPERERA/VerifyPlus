import os
from dotenv import load_dotenv

load_dotenv()


def _truthy(value):
    return str(value).strip().lower() in ('true', '1', 'yes', 'on')


# Accept either Flask-Mail style (MAIL_*) or generic SMTP style (SMTP_*) env vars,
# so providers like Resend / SendGrid / Mailgun work with their own naming.
_mail_server = os.getenv('MAIL_SERVER') or os.getenv('SMTP_HOST') or 'smtp.gmail.com'
_mail_port = int(os.getenv('MAIL_PORT') or os.getenv('SMTP_PORT') or 587)
_mail_username = os.getenv('MAIL_USERNAME') or os.getenv('SMTP_USER')
_mail_password = os.getenv('MAIL_PASSWORD') or os.getenv('SMTP_PASSWORD')
_mail_sender = (
    os.getenv('MAIL_DEFAULT_SENDER')
    or os.getenv('SMTP_FROM')
    or _mail_username
)

# Pick SSL vs STARTTLS based on the port unless the user overrode it explicitly.
# Port 465 = implicit SSL, 587 = STARTTLS.
_explicit_tls = os.getenv('MAIL_USE_TLS')
_explicit_ssl = os.getenv('MAIL_USE_SSL')
if _explicit_ssl is not None:
    _mail_use_ssl = _truthy(_explicit_ssl)
else:
    _mail_use_ssl = _mail_port == 465
if _explicit_tls is not None:
    _mail_use_tls = _truthy(_explicit_tls)
else:
    _mail_use_tls = (not _mail_use_ssl) and _mail_port in (587, 25, 2525)


class Config:
    SECRET_KEY = os.getenv('SECRET_KEY', 'your-secret-key-here')
    SQLALCHEMY_DATABASE_URI = os.getenv('DATABASE_URL', 'sqlite:///verifyplus.db')
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    # Mail / SMTP (leave MAIL_USERNAME / SMTP_USER unset to fall back to console-print OTPs)
    MAIL_SERVER = _mail_server
    MAIL_PORT = _mail_port
    MAIL_USE_TLS = _mail_use_tls
    MAIL_USE_SSL = _mail_use_ssl
    MAIL_USERNAME = _mail_username
    MAIL_PASSWORD = _mail_password
    MAIL_DEFAULT_SENDER = _mail_sender

    # Face Recognition Settings
    FACE_RECOGNITION_TOLERANCE = 0.6
    FACE_RECOGNITION_MODEL = 'hog'  # or 'cnn' for GPU support

    # Admin user (seeded on startup if missing). Leave ADMIN_EMAIL unset to skip seeding.
    ADMIN_EMAIL = os.getenv('ADMIN_EMAIL')
    ADMIN_PASSWORD = os.getenv('ADMIN_PASSWORD')
    ADMIN_NAME = os.getenv('ADMIN_NAME', 'Administrator')
