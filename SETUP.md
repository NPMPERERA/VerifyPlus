# VerifyPlus — Setup & Run Guide

This guide walks through getting the project running from a clean checkout
on a Windows / macOS / Linux machine, and then through the two-user QR
verification demo (customer on one device, bank staff on another).

---

## 1. Prerequisites

Install these once on your machine:

| Tool | Minimum version | Notes |
|---|---|---|
| **Python** | 3.10 or 3.11 (3.12 also works) | `face_recognition` / `dlib_bin` ships pre-built wheels for 3.10 – 3.12. Avoid 3.13 for now. |
| **Node.js** | 20 LTS *recommended* | Node 22 also works thanks to the `html-webpack-plugin` override in `frontend/package.json`. |
| **npm** | bundled with Node | — |
| **Git** | optional | only if you cloned vs. unzipping |
| **A webcam** | required | for face capture at register / login |

> **Why a specific Python version?** `face_recognition` depends on `dlib`,
> which is only painless to install if there's a pre-built wheel for your
> Python. The pinned `dlib_bin==20.0.1` in `requirements.txt` covers
> CPython 3.10 – 3.12 on 64-bit Windows / macOS / Linux. If you're on
> 3.13+ you'll either have to compile `dlib` from source (needs CMake +
> a C++ toolchain) or downgrade Python.

Check what you have:

```bash
python --version
node --version
npm --version
```

---

## 2. Project layout

```
VerifyPlus/
├── backend-flask/
│   ├── verifyplus.py          ← Flask entry point
│   ├── config.py              ← env-driven configuration
│   ├── models.py              ← SQLAlchemy models (User, Transaction, VerificationCode, ...)
│   ├── seed_test_users.py     ← optional: creates Alice / Bob as transfer recipients
│   ├── requirements.txt
│   ├── utils/
│   │   ├── face_recognition_utils.py
│   │   └── otp_utils.py
│   ├── instance/              ← SQLite DB lives here after first run
│   └── .env                   ← secrets (kept in the zip for demo grading)
├── frontend/
│   ├── package.json
│   └── src/
│       ├── index.js, Dashboard.js,
│       ├── LoginPage.js, RegistrationPage.js,
│       ├── OverviewPage.js, PaymentsPage.js, ProfilePage.js,
│       ├── AdminLogin.js, AdminUsers.js,
│       └── …
├── README.md
└── SETUP.md                   ← you are here
```

The zip ships **without** `node_modules/`, the Python `venv/`, the SQLite
DB, or any caches. They're all rebuilt by the steps below.

---

## 3. Backend setup

All commands are run from inside `backend-flask/`.

### 3.1 Create and activate a virtual environment

**Windows (PowerShell):**

```powershell
cd backend-flask
python -m venv venv
.\venv\Scripts\Activate.ps1
```

If PowerShell complains about execution policy, run this once in an
elevated PowerShell window:

```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```

**Windows (cmd.exe):**

```bat
cd backend-flask
python -m venv venv
venv\Scripts\activate.bat
```

**macOS / Linux:**

```bash
cd backend-flask
python3 -m venv venv
source venv/bin/activate
```

After activation your prompt should be prefixed with `(venv)`.

### 3.2 Install Python dependencies

```bash
pip install --upgrade pip
pip install -r requirements.txt
```

Expect this to take 2 – 5 minutes. It downloads `dlib_bin`,
`face_recognition_models`, `opencv-python-headless`, etc.

If `pip install` fails on `dlib_bin`, your Python version is most
likely outside the 3.10 – 3.12 range — see the prerequisites note above.

### 3.3 Review the `.env`

The `.env` file is shipped with sensible demo values. Open
`backend-flask/.env` and skim:

```dotenv
SECRET_KEY=change-me-in-production
DATABASE_URL=sqlite:///verifyplus.db

SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=<the demo gmail address>
SMTP_PASSWORD=<a 16-character Gmail App Password>
SMTP_FROM=<the demo gmail address>

ADMIN_EMAIL=<demo admin email>
ADMIN_PASSWORD=admin123
ADMIN_NAME=Administrator
```

What each one does:

- `SECRET_KEY` — HMAC key for signing JWTs (`HS256`). Rotate in production;
  anyone with this value can forge a token for any user. Used in
  `generate_token` and `require_auth` inside `backend-flask/verifyplus.py`.
- `DATABASE_URL` — SQLAlchemy URI. SQLite by default; swap for Postgres in
  production (`psycopg2-binary` is already in `requirements.txt`).
- `SMTP_*` — Gmail SMTP credentials. If `SMTP_USER` is left blank, OTPs
  are simply printed to the Flask console (handy for offline demos with
  no internet). The bundled value is a Gmail
  [App Password](https://myaccount.google.com/apppasswords).
- `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME` — used by
  `_seed_admin_user()` on every startup. If the email isn't in the DB,
  Flask creates an admin row; if it is, the role is promoted to `admin`.

### 3.4 First run

With the venv active, from `backend-flask/`:

```bash
python verifyplus.py
```

You should see something like:

```
 * Serving Flask app 'verifyplus'
 * Debug mode: on
 * Running on http://127.0.0.1:5000
[admin-seed] Created admin user <ADMIN_EMAIL>.
```

The first run does two things automatically:

1. Creates `backend-flask/instance/verifyplus.db` (SQLite schema).
2. Seeds the admin user from `.env`.

Leave this terminal running.

> **Optional:** populate Alice & Bob as no-login transfer recipients
> (handy for demoing the Payments page). In a second terminal, with the
> venv activated:
>
> ```bash
> python seed_test_users.py
> ```

---

## 4. Frontend setup

In a new terminal, from the project root:

```bash
cd frontend
npm install
npm start
```

`npm install` will pull ~1300 packages on first run (a few minutes).
`npm start` launches the dev server on <http://localhost:3000> and opens
your browser.

### 4.1 How the frontend talks to the backend

The React app calls **relative** URLs (`/login`, `/qr/verify`, etc.). In
development those are routed to Flask by the CRA dev-server proxy. The
proxy target is declared in `frontend/package.json`:

```json
"proxy": "http://127.0.0.1:5000"
```

You don't have to change anything per-machine — as long as Flask is on
port 5000 and CRA is on port 3000, it just works. In production you'd
serve the React build statically and put Flask behind the same origin
(or set `REACT_APP_API_URL` and wire it in).

### 4.2 Browser requirements

The webcam capture pages (`/register`, `/login`) and the staff scanner
(`/dashboard/profile` for bank staff) use `getUserMedia` / `Html5Qrcode`.
Those APIs only work in a **secure context** — `http://localhost:3000`
counts, but a raw LAN IP like `http://192.168.1.x:3000` does **not**.
For testing across two devices, see § 6.

---

## 5. Smoke test (single machine)

1. Open <http://localhost:3000>.
2. Click *Register*, fill the form, capture your face (good lighting!),
   submit. You should land back at login.
3. Sign in with the email + password + face. An OTP is emailed
   (or printed to the Flask console if SMTP is unset).
4. Enter the OTP. You're on the Overview page.
5. Open the Flask console — you should see the request log entries.

If any step fails, scroll to § 8 (Troubleshooting).

---

## 6. Two-device demo (the QR-scan flow)

This is the scenario the project was designed to demo: one person is the
customer, another is the bank staff, and the staff scans the customer's
QR with their phone. The phone needs to reach your laptop, **and** it
needs a secure (HTTPS) origin so the browser will grant camera permission.

The simplest way is **ngrok**.

### 6.1 Install and configure ngrok

1. Sign up for a free account at <https://ngrok.com> and copy your
   authtoken from <https://dashboard.ngrok.com/get-started/your-authtoken>.
2. Install:
   - Windows: `winget install ngrok.ngrok`
   - macOS: `brew install ngrok/ngrok/ngrok`
   - Linux: see <https://ngrok.com/download>
3. Save the authtoken once:
   ```bash
   ngrok config add-authtoken <YOUR_TOKEN>
   ```
4. Open the generated config file (path printed by `ngrok config check`)
   and replace it with:
   ```yaml
   version: "2"
   authtoken: <YOUR_TOKEN>
   tunnels:
     frontend:
       addr: 3000
       proto: http
   ```
   Only **one** tunnel is needed because the CRA proxy already forwards
   API calls to Flask.

### 6.2 Run everything

You'll need three terminals, all running at the same time:

| Terminal | Command | Listens / serves |
|---|---|---|
| 1 | `cd backend-flask && python verifyplus.py` | `http://127.0.0.1:5000` |
| 2 | `cd frontend && npm start` *(see below for env var)* | `http://localhost:3000` |
| 3 | `ngrok start frontend` | a public `https://….ngrok-free.dev` URL |

CRA's dev server rejects unknown hostnames by default, so the ngrok URL
would 502 with "Invalid Host header". Set this **once** in the
frontend terminal *before* `npm start`:

**Windows PowerShell:**

```powershell
$env:DANGEROUSLY_DISABLE_HOST_CHECK="true"
npm start
```

**macOS / Linux:**

```bash
DANGEROUSLY_DISABLE_HOST_CHECK=true npm start
```

When `ngrok start frontend` is running you'll see something like:

```
Forwarding   https://springily-something.ngrok-free.dev -> http://localhost:3000
```

Open that URL in your phone's browser. The free tier shows a one-time
"Visit Site" interstitial; click through it.

### 6.3 Prepare the two users

You need a customer and a bank-staff user. The simplest path:

1. On your **PC**, register two customer accounts through the UI (each
   with a real face capture from the webcam).
2. Go to `<ngrok-url>/admin`, sign in with the `ADMIN_EMAIL` /
   `ADMIN_PASSWORD` from `.env`, complete the admin email-OTP.
3. Open *Manage users* and click *Promote to bank_staff* on one of the
   two customers. Leave the other as customer.

### 6.4 Run the demo

- **PC (customer):** open `<ngrok-url>`, log in as the customer
  (password + face + email OTP). Go to **Profile → Generate
  verification QR**. A QR appears.
- **Phone (bank staff):** open the same `<ngrok-url>`, log in as the
  bank-staff user, go to **Profile → Start scan**. Grant camera
  permission. Aim the phone at the PC monitor.
- The phone should switch to a green *Identity Verified* panel showing
  the customer's name, email, account number, and balance. Scanning the
  same QR again will fail — tokens are single-use.

Open `http://127.0.0.1:4040` in your PC browser to see ngrok's live
request inspector — every API call from the phone is mirrored there,
which is invaluable for debugging.

---

## 7. Useful one-off commands

```bash
# Wipe the DB and start fresh (after schema-affecting edits to models.py)
rm backend-flask/instance/verifyplus.db        # macOS/Linux
Remove-Item backend-flask\instance\verifyplus.db   # PowerShell
python backend-flask/verifyplus.py             # re-creates schema + admin

# Seed Alice & Bob (non-login customers, useful as transfer recipients)
python backend-flask/seed_test_users.py

# Generate a fresh production-strength SECRET_KEY
python -c "import secrets; print(secrets.token_urlsafe(64))"
```

---

## 8. Troubleshooting

**`pip install` fails on `dlib_bin`**
You're probably on Python 3.13+ or a 32-bit interpreter. Install
Python 3.11 or 3.12 (64-bit) and recreate the venv.

**`Failed to compile. SecurityError: Cannot initialize local storage without
a --localstorage-file path`**
You're on Node 22.x and the `html-webpack-plugin` override didn't take.
Delete `frontend/node_modules` and `frontend/package-lock.json`, then re-run
`npm install`. Worst case, downgrade to Node 20 LTS (`fnm install 20`).

**Camera asks for permission then fails on the phone**
Phone must be on an HTTPS origin. Plain `http://192.168.x.y:3000` will
not grant camera permission on iOS Safari or modern Android Chrome.
Use the ngrok URL (§ 6).

**Browser shows "Invalid Host header" via ngrok**
You forgot to set `DANGEROUSLY_DISABLE_HOST_CHECK=true` before
`npm start`. Stop the dev server, export the variable, restart.

**OTP never arrives**
Check the Flask console. If SMTP isn't configured, the OTP is printed
there for development. If SMTP **is** configured and you see an SMTP
auth error in the console, regenerate a Gmail
[App Password](https://myaccount.google.com/apppasswords) and replace
`SMTP_PASSWORD` in `.env`.

**Login keeps returning `Face does not match`**
Make sure the lighting at login matches what you used at registration,
and that your whole face is in frame. The tolerance lives in
`backend-flask/config.py` (`FACE_RECOGNITION_TOLERANCE`, default `0.6`).
Loosen toward `0.7` for a more forgiving demo, tighten toward `0.5`
for stricter matching.

**ngrok URL changes every restart**
That's the free tier. To get a stable subdomain, claim a free static
domain in your ngrok dashboard and add `domain: your-name.ngrok-free.app`
under the `frontend` tunnel in `ngrok.yml`.

---

## 9. Production hardening checklist (not required for grading)

If you ever deploy this for real:

- Replace `SECRET_KEY` with a fresh `secrets.token_urlsafe(64)`.
- Swap SQLite for Postgres via `DATABASE_URL`.
- `npm run build` and serve the static bundle behind nginx / Caddy on
  the same origin as Flask; drop the CRA proxy entirely.
- Put Flask behind `gunicorn` (already in `requirements.txt`):
  `gunicorn -w 4 -b 0.0.0.0:5000 verifyplus:app`.
- Terminate TLS at the reverse proxy with a real certificate
  (Let's Encrypt) — the camera APIs require it on every non-localhost
  origin.
- Remove the admin credentials from `.env` and instead set them in the
  hosting platform's secret store; never commit a real `.env` to git.
- Tighten `CORS(app, resources={...}, origins=…)` from the wide-open
  `*` in `verifyplus.py:25` to the actual front-end origin.
