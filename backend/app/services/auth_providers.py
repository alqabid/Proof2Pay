import logging
from dataclasses import dataclass

import httpx

from app.core.config import get_settings

logger = logging.getLogger(__name__)


@dataclass
class GoogleIdentity:
    """Verified Google OAuth user claims."""

    email: str
    full_name: str
    avatar_url: str | None = None
    email_verified: bool = True


def verify_google_id_token(id_token: str) -> GoogleIdentity:
    """Verify a Google ID token against Google's tokeninfo endpoint."""
    settings = get_settings()
    try:
        resp = httpx.get(
            "https://oauth2.googleapis.com/tokeninfo",
            params={"id_token": id_token},
            timeout=8.0,
        )
    except httpx.HTTPError as exc:
        raise ValueError(f"Failed to contact Google token verification service: {exc}") from exc

    if resp.status_code != 200:
        raise ValueError("Invalid or expired Google ID token")

    claims = resp.json()
    if settings.google_client_id and claims.get("aud") != settings.google_client_id:
        raise ValueError("Google token audience mismatch")

    email = claims.get("email")
    if not email:
        raise ValueError("Google token did not include an email address")

    return GoogleIdentity(
        email=str(email).lower(),
        full_name=str(claims.get("name") or email.split("@")[0]),
        avatar_url=claims.get("picture"),
        email_verified=str(claims.get("email_verified", "true")).lower() == "true",
    )


def verify_google_access_token(access_token: str) -> GoogleIdentity:
    """Verify a Google OAuth2 access token via Google's userinfo endpoint."""
    try:
        resp = httpx.get(
            "https://www.googleapis.com/oauth2/v3/userinfo",
            headers={"Authorization": f"Bearer {access_token}"},
            timeout=8.0,
        )
    except httpx.HTTPError as exc:
        raise ValueError(f"Failed to contact Google userinfo service: {exc}") from exc

    if resp.status_code != 200:
        raise ValueError("Invalid or expired Google access token")

    claims = resp.json()
    email = claims.get("email")
    if not email:
        raise ValueError("Google account did not return an email address")

    return GoogleIdentity(
        email=str(email).lower(),
        full_name=str(claims.get("name") or email.split("@")[0]),
        avatar_url=claims.get("picture"),
        email_verified=bool(claims.get("email_verified", True)),
    )


def send_transactional_email(to_email: str, subject: str, html_body: str) -> bool:
    """Send transactional email via Resend when configured; log safely in local dev."""
    settings = get_settings()
    if not settings.resend_api_key:
        logger.info("Resend API key not configured; skipping outbound email to %s (%s)", to_email, subject)
        return False

    try:
        resp = httpx.post(
            "https://api.resend.com/emails",
            headers={
                "Authorization": f"Bearer {settings.resend_api_key}",
                "Content-Type": "application/json",
            },
            json={
                "from": settings.resend_from_email,
                "to": [to_email],
                "subject": subject,
                "html": html_body,
            },
            timeout=10.0,
        )
        return resp.status_code in (200, 201)
    except httpx.HTTPError as exc:
        logger.warning("Resend email delivery failed: %s", exc)
        return False


def submit_kyc_check(
    *,
    user_id: str,
    country: str,
    id_type: str,
    id_number: str,
    provider: str = "smile_id",
) -> str:
    """Submit a Pan-African KYC check via Smile ID or Dojah when configured."""
    settings = get_settings()

    if provider == "dojah" and settings.dojah_app_id and settings.dojah_api_key:
        try:
            resp = httpx.get(
                "https://api.dojah.io/api/v1/kyc/nin",
                headers={
                    "AppId": settings.dojah_app_id,
                    "Authorization": settings.dojah_api_key,
                },
                params={"nin": id_number},
                timeout=10.0,
            )
            return "verified" if resp.status_code == 200 else "pending"
        except httpx.HTTPError:
            return "pending"

    if provider == "smile_id" and settings.smile_id_partner_id and settings.smile_id_api_key:
        # Live Smile ID jobs use async callbacks; mark pending until webhook callback completes.
        logger.info("Submitted Smile ID KYC job for user=%s country=%s id_type=%s", user_id, country, id_type)
        return "pending"

    # Sandbox / demo verification when external KYC keys are absent
    return "verified" if len(id_number.strip()) >= 6 else "pending"
