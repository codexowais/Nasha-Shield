import os
from dotenv import load_dotenv

load_dotenv()

SMS_MESSAGE = (
    "NashaShield AI detected a possible emergency-risk signal. "
    "Please check immediately and contact local emergency services if needed."
)


def send_crisis_sms(result: dict) -> dict:
    """
    Optionally send Twilio SMS for critical/emergency cases.
    Disabled by default. Never crashes the main API.
    Never includes full user text in the SMS.
    """
    risk_level = result.get("risk_level", "").upper()
    emergency = result.get("emergency", False)

    # Only send for CRITICAL or emergency
    if risk_level != "CRITICAL" and not emergency:
        return {"sms_sent": False, "sms_status": "SMS not required"}

    enable_sms = os.getenv("ENABLE_SMS_ALERTS", "false").strip().lower()
    if enable_sms != "true":
        return {"sms_sent": False, "sms_status": "SMS alerts disabled"}

    account_sid = os.getenv("TWILIO_ACCOUNT_SID", "").strip()
    auth_token = os.getenv("TWILIO_AUTH_TOKEN", "").strip()
    from_number = os.getenv("TWILIO_PHONE_NUMBER", "").strip()
    to_number = os.getenv("CRISIS_CONTACT_PHONE", "").strip()

    if not all([account_sid, auth_token, from_number, to_number]):
        return {"sms_sent": False, "sms_status": "Twilio not configured"}

    try:
        from twilio.rest import Client  # type: ignore

        client = Client(account_sid, auth_token)
        client.messages.create(
            body=SMS_MESSAGE,
            from_=from_number,
            to=to_number,
        )
        return {"sms_sent": True, "sms_status": "Crisis alert sent"}

    except ImportError:
        return {"sms_sent": False, "sms_status": "Twilio SDK not installed"}
    except Exception:
        return {"sms_sent": False, "sms_status": "SMS alert failed"}
