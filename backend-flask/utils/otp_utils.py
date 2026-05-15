import random
from datetime import datetime, timedelta
from html import escape


# --------------------------------------------------------------------------- #
#  Email rendering
# --------------------------------------------------------------------------- #
#  All transactional emails the app sends are short, single-purpose, branded
#  OTP messages.  We keep one base template (header strip + content card +
#  footer) and swap the middle "section" depending on `purpose`.
# --------------------------------------------------------------------------- #

_BRAND_NAVY = '#2a3b5d'
_BRAND_MUTED = '#6b7a99'
_BRAND_BLUE = '#4a90e2'
_BRAND_BLUE_DARK = '#357ab8'
_BG_PAGE = '#f0f4f8'
_BG_CARD = '#ffffff'
_BG_CODE = '#eaf2fb'
_BORDER = '#e9eef6'

_FONT_STACK = (
    "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, "
    "'Helvetica Neue', Arial, sans-serif"
)


def _format_money(amount):
    try:
        return f"Rs. {float(amount):,.2f}"
    except (TypeError, ValueError):
        return f"Rs. {amount}"


def _payment_details_block(payment):
    """Render an HTML <table> summarising a transfer / top-up."""
    kind = (payment.get('kind') or '').lower()
    kind_label = {
        'transfer': 'Money Transfer',
        'topup': 'SIM Top-up',
    }.get(kind, 'Payment')
    counterparty = escape(str(payment.get('counterparty') or '—'))
    amount = _format_money(payment.get('amount'))
    note = payment.get('note')

    rows = [
        ('Type', kind_label),
        ('Amount', amount),
        ('Recipient' if kind == 'transfer' else 'Mobile number', counterparty),
    ]
    if note:
        rows.append(('Note', escape(str(note))))

    row_html = ''.join(
        f"""
        <tr>
          <td style="padding:10px 0;color:{_BRAND_MUTED};font-size:13px;
                     letter-spacing:0.4px;text-transform:uppercase;
                     font-weight:600;width:38%;">{escape(label)}</td>
          <td style="padding:10px 0;color:{_BRAND_NAVY};font-size:15px;
                     font-weight:600;text-align:right;">{value}</td>
        </tr>
        """
        for label, value in rows
    )

    return f"""
    <table role="presentation" cellpadding="0" cellspacing="0" border="0"
           width="100%" style="margin:20px 0 4px;border-collapse:collapse;
           border-top:1px solid {_BORDER};border-bottom:1px solid {_BORDER};">
      {row_html}
    </table>
    """


def _render_email(otp, purpose, context):
    """Build (subject, html, text) for a given OTP delivery.

    `context` is an optional dict that may contain:
      - user_name : greeting line personalisation
      - is_admin  : tweaks copy for admin sign-in
      - payment   : dict(kind, counterparty, amount, note) for payment OTPs
    """
    context = context or {}
    name = (context.get('user_name') or '').strip()
    is_admin = bool(context.get('is_admin'))
    payment = context.get('payment')

    greeting = f"Hi {escape(name.split()[0])}," if name else "Hi there,"

    if purpose == 'payment':
        subject = 'Confirm your VerifyPlus payment'
        heading = 'Authorise your payment'
        intro = (
            "Use the one-time code below to confirm the transaction. "
            "We will only execute the payment after you enter this code."
        )
    elif is_admin:
        subject = 'Your VerifyPlus admin sign-in code'
        heading = 'Admin sign-in code'
        intro = (
            "Use this one-time code to complete signing in to the "
            "VerifyPlus admin portal."
        )
    else:
        subject = 'Your VerifyPlus sign-in code'
        heading = 'Your sign-in code'
        intro = (
            "Use this one-time code to finish signing in to your "
            "VerifyPlus account."
        )

    payment_block = _payment_details_block(payment) if payment else ''

    # Inline-styled, table-based HTML — Gmail, Outlook and iOS Mail all
    # render this consistently.
    html = f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>{escape(subject)}</title>
</head>
<body style="margin:0;padding:0;background:{_BG_PAGE};font-family:{_FONT_STACK};
             color:{_BRAND_NAVY};">
  <!-- Preheader (hidden, shown as preview in inbox list) -->
  <div style="display:none;max-height:0;overflow:hidden;color:transparent;">
    Your VerifyPlus one-time code is {otp}. It expires in 5 minutes.
  </div>

  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
         border="0" style="background:{_BG_PAGE};padding:32px 16px;">
    <tr>
      <td align="center">

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
               border="0" style="max-width:560px;background:{_BG_CARD};
               border-radius:16px;box-shadow:0 4px 24px rgba(60,80,120,0.10);
               overflow:hidden;">

          <!-- Brand header strip -->
          <tr>
            <td style="background:linear-gradient(90deg,{_BRAND_BLUE} 0%,
                       {_BRAND_BLUE_DARK} 100%);padding:22px 28px;color:#ffffff;">
              <table role="presentation" width="100%" cellpadding="0"
                     cellspacing="0" border="0">
                <tr>
                  <td valign="middle" style="font-size:0;">
                    <table role="presentation" cellpadding="0" cellspacing="0"
                           border="0" style="display:inline-block;
                           vertical-align:middle;">
                      <tr>
                        <td width="40" height="40" align="center" valign="middle"
                            style="background:rgba(255,255,255,0.18);
                            border-radius:10px;color:#ffffff;font-weight:800;
                            font-size:16px;letter-spacing:0.5px;
                            font-family:{_FONT_STACK};">V+</td>
                      </tr>
                    </table>
                    <span style="display:inline-block;vertical-align:middle;
                                 margin-left:12px;font-size:18px;font-weight:700;
                                 letter-spacing:-0.2px;">VerifyPlus</span>
                  </td>
                  <td align="right" valign="middle"
                      style="font-size:12px;font-weight:600;letter-spacing:0.6px;
                             text-transform:uppercase;opacity:0.85;">
                    Secure&nbsp;Banking
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:30px 32px 8px;">
              <p style="margin:0 0 8px;color:{_BRAND_MUTED};font-size:14px;">
                {greeting}
              </p>
              <h1 style="margin:0 0 10px;color:{_BRAND_NAVY};font-size:22px;
                         font-weight:700;letter-spacing:-0.2px;">
                {heading}
              </h1>
              <p style="margin:0 0 18px;color:{_BRAND_MUTED};font-size:15px;
                        line-height:1.55;">
                {intro}
              </p>

              <!-- OTP box -->
              <table role="presentation" width="100%" cellpadding="0"
                     cellspacing="0" border="0">
                <tr>
                  <td align="center" style="background:{_BG_CODE};
                       border:1px solid {_BORDER};border-radius:12px;
                       padding:18px 16px;">
                    <div style="font-size:12px;color:{_BRAND_MUTED};
                                letter-spacing:1px;text-transform:uppercase;
                                font-weight:700;margin-bottom:8px;">
                      Your verification code
                    </div>
                    <div style="font-family:'SFMono-Regular',Consolas,
                                'Liberation Mono',Menlo,monospace;
                                font-size:34px;font-weight:700;
                                color:{_BRAND_NAVY};letter-spacing:8px;">
                      {otp}
                    </div>
                    <div style="margin-top:10px;font-size:13px;
                                color:{_BRAND_MUTED};">
                      Expires in <strong style="color:{_BRAND_NAVY};">5
                      minutes</strong>
                    </div>
                  </td>
                </tr>
              </table>

              {payment_block}

              <!-- Security note -->
              <div style="margin-top:22px;padding:14px 16px;background:#fff8e6;
                          border:1px solid #f0d28a;border-radius:10px;
                          color:#7a5d00;font-size:13px;line-height:1.5;">
                <strong>Security tip:</strong> VerifyPlus staff will never
                ask for this code. If you didn't request it, you can safely
                ignore this email — no action will be taken on your account.
              </div>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:18px 32px 26px;border-top:1px solid {_BORDER};">
              <p style="margin:0;color:{_BRAND_MUTED};font-size:12px;
                        line-height:1.6;text-align:center;">
                This is an automated message from VerifyPlus.<br>
                Please do not reply to this email.
              </p>
            </td>
          </tr>

        </table>

        <p style="margin:18px 0 0;color:{_BRAND_MUTED};font-size:11px;
                  letter-spacing:0.4px;">
          &copy; VerifyPlus &middot; Multi-factor secure banking
        </p>
      </td>
    </tr>
  </table>
</body>
</html>"""

    # Plain-text fallback — every modern mail client supports HTML, but
    # spam filters score better when both parts are present and the
    # plain part is a real, sensible message.
    text_lines = [
        f"{greeting.replace('&nbsp;', ' ')}",
        '',
        heading,
        '-' * len(heading),
        intro,
        '',
        f"Your verification code: {otp}",
        "It expires in 5 minutes.",
    ]
    if payment:
        text_lines += [
            '',
            'Payment details:',
            f"  Type      : {('Money Transfer' if payment.get('kind') == 'transfer' else 'SIM Top-up' if payment.get('kind') == 'topup' else 'Payment')}",
            f"  Amount    : {_format_money(payment.get('amount'))}",
            f"  {'Recipient' if payment.get('kind') == 'transfer' else 'Mobile no'} : {payment.get('counterparty')}",
        ]
        if payment.get('note'):
            text_lines.append(f"  Note      : {payment.get('note')}")
    text_lines += [
        '',
        "If you did not request this code, please ignore this email — no",
        "action will be taken on your account.",
        '',
        "— VerifyPlus",
    ]
    text = '\n'.join(text_lines)

    return subject, html, text


# --------------------------------------------------------------------------- #
#  OTP generation, delivery, and verification
# --------------------------------------------------------------------------- #


def generate_otp():
    """Generate a 6-digit OTP."""
    return str(random.randint(100000, 999999))


def send_otp_via_sms(target, otp, purpose='login', context=None):
    """Deliver an OTP. Despite the legacy name, this sends an HTML email via
    Flask-Mail when MAIL_USERNAME is configured, and falls back to a console
    print otherwise so dev still works without credentials.

    `target` is the user's email address.
    `purpose` is 'login' or 'payment'.
    `context` is an optional dict (see `_render_email`) with extra fields used
    to personalise the message (user_name, is_admin, payment details).
    """
    from flask import current_app

    subject, html, text = _render_email(otp, purpose, context)

    if current_app and current_app.config.get('MAIL_USERNAME'):
        try:
            from flask_mail import Message
            mail = current_app.extensions.get('mail')
            if mail is None:
                raise RuntimeError('Flask-Mail is not initialized on the app')
            sender = current_app.config.get('MAIL_DEFAULT_SENDER')
            print(
                f"[otp_utils] Sending OTP via SMTP "
                f"from={sender} to={target} purpose={purpose} "
                f"server={current_app.config.get('MAIL_SERVER')}:"
                f"{current_app.config.get('MAIL_PORT')}"
            )
            msg = Message(
                subject=subject,
                recipients=[target],
                body=text,
                html=html,
            )
            mail.send(msg)
            print(f"[otp_utils] SMTP server accepted message for {target}.")
            return True
        except Exception as e:
            print(f"[otp_utils] Email send failed, falling back to console: {e!r}")

    print(f"\n=== OTP for {target} ({purpose}) ===")
    print(f"Your VerifyPlus OTP is: {otp}")
    if context and context.get('payment'):
        p = context['payment']
        print(f"  for {p.get('kind')} of {_format_money(p.get('amount'))} "
              f"to {p.get('counterparty')}")
    print("===========================\n")
    return True


def create_otp_record(user_id, db, purpose='login', payload=None):
    """Create a new OTP record in the database."""
    from models import OTP

    otp = OTP(
        user_id=user_id,
        code=generate_otp(),
        purpose=purpose,
        payload=payload,
        expires_at=datetime.utcnow() + timedelta(minutes=5),
    )
    db.session.add(otp)
    db.session.commit()
    return otp


def verify_otp(user_id, otp_code, db, purpose='login'):
    """Verify OTP for a given purpose and mark it as used if valid."""
    from models import OTP

    otp = OTP.query.filter_by(
        user_id=user_id,
        code=otp_code,
        purpose=purpose,
        is_used=False,
    ).first()

    if not otp:
        return False
    if otp.expires_at < datetime.utcnow():
        return False

    otp.is_used = True
    db.session.commit()
    return True
