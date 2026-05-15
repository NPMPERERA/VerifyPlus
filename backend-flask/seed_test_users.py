"""One-shot script that creates two test customer accounts so you can
transfer money to them and see balances change in the admin UI.

These accounts have no face encoding, so they can't be signed in to via the
web UI - they exist purely as transfer recipients. Re-running the script is
safe; existing users are skipped.

Usage:
    .\\venv\\Scripts\\python.exe seed_test_users.py
"""

from verifyplus import app, db
from models import User

TEST_USERS = [
    {
        'email': 'alice@test.local',
        'name': 'Alice Tester',
        'phone': '+94770000001',
        'password': 'alice123',
        'account_number': '100000000001',
        'starting_balance': 5000.00,
    },
    {
        'email': 'bob@test.local',
        'name': 'Bob Tester',
        'phone': '+94770000002',
        'password': 'bob123',
        'account_number': '100000000002',
        'starting_balance': 5000.00,
    },
]


def main():
    with app.app_context():
        created = []
        skipped = []
        for spec in TEST_USERS:
            existing = User.query.filter_by(email=spec['email']).first()
            if existing:
                skipped.append(existing)
                continue
            user = User(
                email=spec['email'],
                name=spec['name'],
                phone=spec['phone'],
                role='customer',
                account_number=spec['account_number'],
                balance=spec['starting_balance'],
                face_encoding=None,
            )
            user.set_password(spec['password'])
            db.session.add(user)
            created.append(user)
        db.session.commit()

        print('\n=== Test users ===')
        for u in created:
            print(f"  CREATED  {u.name:<14} email={u.email:<20} acct={u.account_number}  balance=Rs.{float(u.balance):.2f}")
        for u in skipped:
            print(f"  EXISTS   {u.name:<14} email={u.email:<20} acct={u.account_number}  balance=Rs.{float(u.balance):.2f}")
        print('==================\n')


if __name__ == '__main__':
    main()
