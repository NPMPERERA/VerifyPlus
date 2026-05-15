from flask import Flask, request, jsonify, g #main web framework
from flask_cors import CORS
from flask_mail import Mail
from config import Config #loads web
from models import db, User, OTP, Transaction, VerificationCode
from utils.otp_utils import create_otp_record, verify_otp, send_otp_via_sms
from utils.face_recognition_utils import (
    decode_base64_image,
    get_face_encoding,
    compare_faces,
    encoding_to_json,
    json_to_encoding,
)
from datetime import datetime, timedelta
from decimal import Decimal, InvalidOperation
from functools import wraps
import jwt #to create JWT token authentication
import json
import secrets
import random
import cv2

app = Flask(__name__) #handle requests, connect to db and allow frontend to access 
app.config.from_object(Config)
CORS(app, resources={r"/*": {"origins": "*"}})
db.init_app(app)
mail = Mail(app)

def generate_token(user_id): # this creates a JWT token for the user
    """Generate JWT token for authenticated user."""
    return jwt.encode(
        {'user_id': user_id, 'exp': datetime.utcnow() + timedelta(days=1)},
        app.config['SECRET_KEY'],
        algorithm='HS256'
    )


def _generate_account_number():
    """12-digit demo account number, retried on the rare collision."""
    for _ in range(5):
        candidate = ''.join(str(random.randint(0, 9)) for _ in range(12))
        if not User.query.filter_by(account_number=candidate).first():
            return candidate
    return ''.join(str(random.randint(0, 9)) for _ in range(12))


def _user_dict(user):
    return {
        'id': user.id,
        'name': user.name,
        'email': user.email,
        'phone': user.phone,
        'role': user.role,
        'account_number': user.account_number,
        'balance': float(user.balance) if user.balance is not None else 0.0,
    }


def require_auth(fn):
    """Decode the Bearer JWT and stash the User on flask.g."""
    @wraps(fn)
    def wrapper(*args, **kwargs):
        auth = request.headers.get('Authorization', '')
        if not auth.lower().startswith('bearer '):
            return jsonify({'message': 'Missing or invalid Authorization header'}), 401
        token = auth.split(None, 1)[1].strip()
        try:
            payload = jwt.decode(token, app.config['SECRET_KEY'], algorithms=['HS256'])
        except jwt.ExpiredSignatureError:
            return jsonify({'message': 'Token expired'}), 401
        except jwt.InvalidTokenError:
            return jsonify({'message': 'Invalid token'}), 401
        user = User.query.get(payload.get('user_id'))
        if not user:
            return jsonify({'message': 'User not found'}), 401
        g.current_user = user
        return fn(*args, **kwargs)
    return wrapper


def require_role(role):
    def deco(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            if getattr(g, 'current_user', None) is None or g.current_user.role != role:
                return jsonify({'message': 'Forbidden'}), 403
            return fn(*args, **kwargs)
        return wrapper
    return deco

@app.route('/register', methods=['POST', 'OPTIONS']) # handle new user registration
def register():
    if request.method == 'OPTIONS':
        return '', 200
        
    try:
        print("\n=== Registration Request ===")
        print("Request Content-Type:", request.content_type)
        print("Request Headers:", dict(request.headers))
        
        data = request.get_json()
        print("Received data keys:", list(data.keys()) if data else "No data") # check existing users
        
        if not data:
            print("No data provided in request")
            return jsonify({'message': 'No data provided'}), 400
            
        # Validate required fields
        required_fields = ['email', 'name', 'password', 'phoneNumber'] #fields cant be empty 
        missing_fields = [field for field in required_fields if not data.get(field)]
        if missing_fields:
            print(f"Missing required fields: {missing_fields}")
            return jsonify({'message': f'Missing required fields: {", ".join(missing_fields)}'}), 400
            
        email = data.get('email')
        if not email:
            print("Email is missing")
            return jsonify({'message': 'Email is required'}), 400
            
        if User.query.filter_by(email=email).first():
            print(f"Email already registered: {email}")
            return jsonify({'message': 'Email already registered'}), 400
            
        # Validate and encode the submitted face before creating the user
        face_image = data.get('faceImage')
        if not face_image:
            return jsonify({'message': 'Face image is required'}), 400
        try:
            bgr = decode_base64_image(face_image)
            rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
            face_encoding_vec = get_face_encoding(rgb)
        except Exception as e:
            print(f"Face encoding error during registration: {e}")
            return jsonify({'message': 'Could not process face image. Please retake the photo.'}), 400
        if face_encoding_vec is None:
            return jsonify({
                'message': 'No face detected, please retake the photo with better lighting.'
            }), 400

        # Create new user. Public registration always creates a Customer;
        # bank staff are provisioned by an admin via the /admin/users page.
        try:
            print("\nCreating user...")
            user = User(
                email=email,
                name=data.get('name'),
                phone=data.get('phoneNumber'),
                role='customer',
                account_number=_generate_account_number(),
                balance=5000.00,
                face_encoding=json.dumps(encoding_to_json(face_encoding_vec)),
            )
            user.set_password(data.get('password'))

            db.session.add(user)
            db.session.commit()
            print("User created successfully")
        except Exception as e:
            print(f"Error creating user: {str(e)}")
            import traceback
            print("Full traceback:")
            print(traceback.format_exc())
            db.session.rollback()
            return jsonify({'message': 'Error creating user account'}), 500
        
        return jsonify({
            'message': 'Registration successful!',
            'user': {
                'name': user.name,
                'email': user.email
            }
        }), 200
    except Exception as e:
        print(f"\nRegistration error: {str(e)}")
        import traceback
        print("Full traceback:")
        print(traceback.format_exc())
        return jsonify({'message': 'An error occurred during registration'}), 500

@app.route('/login', methods=['POST']) # handle user login
def login():
    try:
        data = request.get_json()
        email = data.get('email')
        password = data.get('password')
        
        user = User.query.filter_by(email=email).first()
        if not user or not user.check_password(password):
            return jsonify({'message': 'Invalid email or password'}), 401

        # Admins do not have a registered face and must use the admin portal.
        if user.role == 'admin':
            return jsonify({
                'message': 'Admins must sign in at the admin portal (/admin).'
            }), 403

        # Verify face before issuing an OTP
        face_image = data.get('faceImage')
        if not face_image:
            return jsonify({'message': 'Face image is required'}), 400
        if not user.face_encoding:
            return jsonify({
                'message': 'No face is registered for this account. Please re-register.'
            }), 400
        try:
            bgr = decode_base64_image(face_image)
            rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
            submitted_encoding = get_face_encoding(rgb)
        except Exception as e:
            print(f"Face encoding error during login: {e}")
            return jsonify({'message': 'Could not process face image. Please retake the photo.'}), 400
        if submitted_encoding is None:
            return jsonify({'message': 'No face detected, please retake the photo.'}), 400

        stored_encoding = json_to_encoding(json.loads(user.face_encoding))
        if not compare_faces(
            stored_encoding,
            submitted_encoding,
            tolerance=app.config['FACE_RECOGNITION_TOLERANCE'],
        ):
            return jsonify({'message': 'Face does not match the registered user'}), 401

        # Generate and email OTP
        otp = create_otp_record(user.id, db, purpose='login')
        if not send_otp_via_sms(
            user.email,
            otp.code,
            purpose='login',
            context={'user_name': user.name},
        ):
            return jsonify({'message': 'Failed to send OTP'}), 500

        # Update last login
        user.last_login = datetime.utcnow()
        db.session.commit()
        
        return jsonify({
            'message': 'Login successful. OTP sent to your email.',
            'otp_sent': True
        }), 200
    except Exception as e:
        print(f"Login error: {str(e)}")
        return jsonify({'message': 'An error occurred during login'}), 500

@app.route('/verify_otp', methods=['POST']) #verify the OTP entered by user
def verify_otp_endpoint():
    try:
        data = request.get_json()
        email = data.get('email')
        otp_code = data.get('otp')
        
        user = User.query.filter_by(email=email).first()
        if not user:
            return jsonify({'message': 'User not found'}), 404
            
        if verify_otp(user.id, otp_code, db, purpose='login'):
            token = generate_token(user.id)
            return jsonify({
                'message': 'OTP verified. Login complete!',
                'token': token,
                'user': {
                    'id': user.id,
                    'name': user.name,
                    'email': user.email,
                    'phone': user.phone,
                    'role': getattr(user, 'role', 'customer'),
                    'account_number': getattr(user, 'account_number', None),
                    'balance': float(user.balance) if getattr(user, 'balance', None) is not None else 0.0,
                }
            }), 200
        else:
            return jsonify({'message': 'Invalid or expired OTP'}), 401
    except Exception as e:
        print(f"OTP verification error: {str(e)}")
        return jsonify({'message': 'An error occurred during OTP verification'}), 500

@app.route('/user', methods=['GET'])
@require_auth
def get_current_user():
    return jsonify(_user_dict(g.current_user)), 200


@app.route('/transactions', methods=['GET'])
@require_auth
def list_transactions():
    rows = (Transaction.query
            .filter_by(user_id=g.current_user.id)
            .order_by(Transaction.created_at.desc())
            .limit(20)
            .all())
    return jsonify([
        {
            'id': t.id,
            'kind': t.kind,
            'counterparty': t.counterparty,
            'amount': float(t.amount),
            'status': t.status,
            'note': t.note,
            'created_at': t.created_at.isoformat() if t.created_at else None,
        }
        for t in rows
    ]), 200


@app.route('/payments/request_otp', methods=['POST'])
@require_auth
def payments_request_otp():
    data = request.get_json() or {}
    kind = (data.get('kind') or '').strip().lower()
    counterparty = (data.get('counterparty') or '').strip()
    note = (data.get('note') or '').strip() or None

    if kind not in ('transfer', 'topup'):
        return jsonify({'message': "kind must be 'transfer' or 'topup'"}), 400
    if not counterparty:
        return jsonify({'message': 'counterparty is required'}), 400

    try:
        amount = Decimal(str(data.get('amount')))
    except (InvalidOperation, TypeError):
        return jsonify({'message': 'amount must be a number'}), 400
    if amount <= 0:
        return jsonify({'message': 'amount must be greater than 0'}), 400

    if Decimal(str(g.current_user.balance or 0)) < amount:
        return jsonify({'message': 'Insufficient balance'}), 400

    payment_payload = {
        'kind': kind,
        'counterparty': counterparty,
        'amount': str(amount),
        'note': note,
    }
    payload = json.dumps(payment_payload)
    otp = create_otp_record(g.current_user.id, db, purpose='payment', payload=payload)
    send_otp_via_sms(
        g.current_user.email,
        otp.code,
        purpose='payment',
        context={
            'user_name': g.current_user.name,
            'payment': payment_payload,
        },
    )

    return jsonify({
        'message': 'OTP sent to your email.',
        'otp_id': otp.id,
        'masked_email': _mask_email(g.current_user.email),
    }), 200


@app.route('/payments/confirm', methods=['POST'])
@require_auth
def payments_confirm():
    data = request.get_json() or {}
    otp_id = data.get('otp_id')
    code = (data.get('code') or '').strip()

    if not otp_id or not code:
        return jsonify({'message': 'otp_id and code are required'}), 400

    otp = OTP.query.filter_by(id=otp_id, user_id=g.current_user.id, purpose='payment').first()
    if not otp:
        return jsonify({'message': 'Invalid OTP request'}), 404
    if otp.is_used:
        return jsonify({'message': 'OTP already used'}), 410
    if otp.expires_at < datetime.utcnow():
        return jsonify({'message': 'OTP expired'}), 410
    if otp.code != code:
        return jsonify({'message': 'Incorrect OTP'}), 401

    try:
        payload = json.loads(otp.payload or '{}')
        kind = payload['kind']
        counterparty = payload['counterparty']
        amount = Decimal(payload['amount'])
        note = payload.get('note')
    except (ValueError, KeyError, InvalidOperation):
        return jsonify({'message': 'Corrupt payment payload'}), 500

    if Decimal(str(g.current_user.balance or 0)) < amount:
        return jsonify({'message': 'Insufficient balance'}), 400

    g.current_user.balance = Decimal(str(g.current_user.balance or 0)) - amount
    otp.is_used = True

    txn = Transaction(
        user_id=g.current_user.id,
        kind=kind,
        counterparty=counterparty,
        amount=amount,
        status='completed',
        note=note,
    )
    db.session.add(txn)

    # If this is a transfer and the counterparty matches a real account_number,
    # credit that user and record a mirror "received" transaction on their side.
    if kind == 'transfer':
        recipient = User.query.filter_by(account_number=counterparty).first()
        if recipient and recipient.id != g.current_user.id:
            recipient.balance = Decimal(str(recipient.balance or 0)) + amount
            db.session.add(Transaction(
                user_id=recipient.id,
                kind='received',
                counterparty=g.current_user.account_number or g.current_user.email,
                amount=amount,
                status='completed',
                note=note or f'From {g.current_user.name or g.current_user.email}',
            ))

    db.session.commit()

    return jsonify({
        'message': 'Payment successful',
        'balance': float(g.current_user.balance),
        'transaction': {
            'id': txn.id,
            'kind': txn.kind,
            'counterparty': txn.counterparty,
            'amount': float(txn.amount),
            'status': txn.status,
            'note': txn.note,
            'created_at': txn.created_at.isoformat() if txn.created_at else None,
        },
    }), 200


@app.route('/qr/generate', methods=['POST'])
@require_auth
def qr_generate():
    now = datetime.utcnow()
    # Invalidate any prior unused codes so only one is ever live
    (VerificationCode.query
        .filter_by(user_id=g.current_user.id, used_at=None)
        .update({'used_at': now}))

    code = VerificationCode(
        user_id=g.current_user.id,
        token=secrets.token_urlsafe(32),
        expires_at=now + timedelta(minutes=5),
    )
    db.session.add(code)
    db.session.commit()

    return jsonify({
        'token': code.token,
        'expires_at': code.expires_at.isoformat() + 'Z',
    }), 200


@app.route('/qr/verify', methods=['POST'])
@require_auth
@require_role('bank_staff')
def qr_verify():
    data = request.get_json() or {}
    token = (data.get('token') or '').strip()
    if not token:
        return jsonify({'message': 'token is required'}), 400

    code = VerificationCode.query.filter_by(token=token).first()
    if not code:
        return jsonify({'message': 'Invalid code'}), 404
    if code.used_at is not None:
        return jsonify({'message': 'Code already used'}), 410
    if code.expires_at < datetime.utcnow():
        return jsonify({'message': 'Code expired'}), 410

    code.used_at = datetime.utcnow()
    db.session.commit()

    customer = User.query.get(code.user_id)
    if not customer:
        return jsonify({'message': 'Customer not found'}), 404

    return jsonify({
        'verified_at': code.used_at.isoformat() + 'Z',
        'customer': _user_dict(customer),
    }), 200


@app.route('/admin/login', methods=['POST'])
def admin_login():
    """Issue an OTP to the admin's registered email after verifying the password.
    No face check - admins are server-provisioned via env vars."""
    try:
        data = request.get_json() or {}
        email = (data.get('email') or '').strip().lower()
        password = data.get('password') or ''
        if not email or not password:
            return jsonify({'message': 'Email and password are required'}), 400

        user = User.query.filter_by(email=email).first()
        if not user or user.role != 'admin' or not user.check_password(password):
            return jsonify({'message': 'Invalid admin credentials'}), 401

        otp = create_otp_record(user.id, db, purpose='login')
        if not send_otp_via_sms(
            user.email,
            otp.code,
            purpose='login',
            context={'user_name': user.name, 'is_admin': True},
        ):
            return jsonify({'message': 'Failed to send OTP'}), 500

        return jsonify({
            'message': f'OTP sent to {_mask_email(user.email)}',
            'otp_sent': True,
        }), 200
    except Exception as e:
        print(f"Admin login error: {str(e)}")
        return jsonify({'message': 'An error occurred during admin login'}), 500


@app.route('/admin/verify_otp', methods=['POST'])
def admin_verify_otp():
    """Verify the admin OTP and return a JWT bound to the admin user."""
    try:
        data = request.get_json() or {}
        email = (data.get('email') or '').strip().lower()
        otp_code = data.get('otp')

        user = User.query.filter_by(email=email).first()
        if not user or user.role != 'admin':
            return jsonify({'message': 'Admin not found'}), 404

        if verify_otp(user.id, otp_code, db, purpose='login'):
            token = generate_token(user.id)
            return jsonify({
                'message': 'OTP verified. Admin signed in.',
                'token': token,
                'user': _user_dict(user),
            }), 200
        return jsonify({'message': 'Invalid or expired OTP'}), 401
    except Exception as e:
        print(f"Admin OTP verification error: {str(e)}")
        return jsonify({'message': 'An error occurred during admin OTP verification'}), 500


@app.route('/admin/users', methods=['GET'])
@require_auth
@require_role('admin')
def admin_list_users():
    """List every non-admin user so the admin UI can manage their roles."""
    users = (User.query
             .filter(User.role != 'admin')
             .order_by(User.id.asc())
             .all())
    return jsonify([
        {
            **_user_dict(u),
            'created_at': u.last_login.isoformat() if u.last_login else None,
        }
        for u in users
    ]), 200


@app.route('/admin/users/<int:user_id>/role', methods=['POST'])
@require_auth
@require_role('admin')
def admin_set_user_role(user_id):
    """Toggle a user between 'customer' and 'bank_staff'."""
    data = request.get_json() or {}
    new_role = (data.get('role') or '').strip().lower()
    if new_role not in ('customer', 'bank_staff'):
        return jsonify({'message': "role must be 'customer' or 'bank_staff'"}), 400

    target = User.query.get(user_id)
    if not target:
        return jsonify({'message': 'User not found'}), 404
    if target.role == 'admin':
        return jsonify({'message': 'Cannot modify admin role'}), 403

    target.role = new_role
    db.session.commit()
    return jsonify(_user_dict(target)), 200


def _mask_email(email):
    """Return e.g. 'jo***@example.com' for nicer UX."""
    if not email or '@' not in email:
        return email
    local, _, domain = email.partition('@')
    if len(local) <= 2:
        masked_local = local[0] + '*'
    else:
        masked_local = local[:2] + '*' * (len(local) - 2)
    return f"{masked_local}@{domain}"


def _seed_admin_user():
    """Create the admin user from environment variables if none exists yet."""
    admin_email = app.config.get('ADMIN_EMAIL')
    admin_password = app.config.get('ADMIN_PASSWORD')
    if not admin_email or not admin_password:
        print('[admin-seed] ADMIN_EMAIL/ADMIN_PASSWORD not set; skipping admin seed.')
        return
    existing = User.query.filter_by(email=admin_email).first()
    if existing:
        if existing.role != 'admin':
            existing.role = 'admin'
            db.session.commit()
            print(f"[admin-seed] Promoted existing user {admin_email} to admin.")
        return
    admin = User(
        email=admin_email,
        name=app.config.get('ADMIN_NAME') or 'Administrator',
        phone='-',
        role='admin',
        account_number=None,
        balance=0,
        face_encoding=None,
    )
    admin.set_password(admin_password)
    db.session.add(admin)
    db.session.commit()
    print(f"[admin-seed] Created admin user {admin_email}.")


if __name__ == '__main__': #allows the app to run
    with app.app_context():
        db.create_all()
        _seed_admin_user()
    app.run(debug=True)