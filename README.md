# VerifyPlus — Multi-Factor Banking Authentication

VerifyPlus is a demo banking web app that combines three independent
authentication factors before letting a user transact:

1. Password (bcrypt-hashed at rest)
2. Face recognition (`face_recognition` / dlib, 128-d encoding)
3. Email OTP

Once authenticated, customers can transfer money, top up SIMs, and present a
single-use **QR identity code** that bank-staff users scan in person to confirm
who they are.

## Stack

- **Backend** — Flask 3, SQLAlchemy, JWT auth, Flask-Mail, `face_recognition`,
  `opencv-python-headless`
- **Frontend** — React 18 (Create React App), React Router 6, `html5-qrcode`
  for camera-based scanning, `qrcode.react` for rendering
- **Database** — SQLite (file at `backend-flask/instance/verifyplus.db`,
  auto-created on first run)
- **Mail** — Gmail SMTP by default; falls back to printing the OTP in the
  Flask console if `SMTP_USER` / `MAIL_USERNAME` is left blank.

## Roles

| Role | Sign-up | What they can do |
|---|---|---|
| **Customer** | Public `/register` (password + face) | Transfers, recharges, generate verification QR |
| **Bank Staff** | Promoted from a customer by an admin | Scan a customer's QR to verify identity |
| **Admin** | Seeded from `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `.env` | Promote / demote users at `/admin` |

The role radio has been removed from `/register` — every public sign-up is
hard-coded to **customer** server-side. To get a bank-staff account, an admin
opens *Manage users* at `/admin` and toggles the role.

## Quick start

See **[SETUP.md](./SETUP.md)** for the full step-by-step setup, including
how to seed the admin, test the QR flow with a phone via ngrok, and run the
two-user demo.

TL;DR for a local single-machine run:

```bash
# Backend
cd backend-flask
python -m venv venv
.\venv\Scripts\activate          # Windows  (use `source venv/bin/activate` on macOS/Linux)
pip install -r requirements.txt
python verifyplus.py             # serves http://127.0.0.1:5000
```

```bash
# Frontend (new terminal)
cd frontend
npm install
npm start                        # serves http://localhost:3000
```

Open <http://localhost:3000>, register a face on the webcam, then sign in.

## API endpoints

| Method | Path | Purpose |
|---|---|---|
| POST | `/register` | Public customer sign-up (requires `faceImage`) |
| POST | `/login` | Password + face → emails OTP |
| POST | `/verify_otp` | OTP → returns JWT + user |
| GET  | `/user` | Current user (Bearer JWT) |
| GET  | `/transactions` | Last 20 transactions for current user |
| POST | `/payments/request_otp` | Start a transfer / SIM top-up; emails OTP |
| POST | `/payments/confirm` | Confirm payment OTP and execute |
| POST | `/qr/generate` | Customer issues a single-use identity QR token |
| POST | `/qr/verify` | Bank-staff-only; consumes token, returns identity |
| POST | `/admin/login` | Admin email + password → emails OTP |
| POST | `/admin/verify_otp` | Admin OTP → returns JWT |
| GET  | `/admin/users` | Admin-only; list all users |
| POST | `/admin/users/:id/role` | Admin-only; toggle customer ↔ bank_staff |

## Security notes

- `SECRET_KEY` in `.env` signs the JWTs (`HS256`). Rotate it in production —
  anyone with that value can mint a token for any `user_id`, including the
  admin. See `generate_token` / `require_auth` in `backend-flask/verifyplus.py`.
- Use HTTPS in production. Camera APIs (`getUserMedia`) and PWA features
  require a secure context; ngrok / a real TLS cert is mandatory for the
  scanner to work on mobile.
- The seeded admin credentials in `.env` are for demo only.
