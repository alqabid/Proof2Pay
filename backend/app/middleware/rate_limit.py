from collections import defaultdict
import time
import weakref

from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Proxy-aware sliding-window rate limiter with automatic stale-IP cleanup."""

    _instances: "weakref.WeakSet[RateLimitMiddleware]" = weakref.WeakSet()

    def __init__(self, app, max_requests: int = 300, window_seconds: int = 60):
        super().__init__(app)
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._hits: dict[str, list[float]] = defaultdict(list)
        self._last_prune = time.time()
        RateLimitMiddleware._instances.add(self)

    @classmethod
    def reset_all(cls) -> None:
        """Clear all recorded rate-limit buckets (used by test fixtures)."""
        for instance in list(cls._instances):
            instance._hits.clear()

    @staticmethod
    def _get_client_ip(request: Request) -> str:
        cf_ip = request.headers.get("cf-connecting-ip")
        if cf_ip:
            return cf_ip.strip()
        xff = request.headers.get("x-forwarded-for")
        if xff:
            return xff.split(",")[0].strip()
        x_real = request.headers.get("x-real-ip")
        if x_real:
            return x_real.strip()
        return request.client.host if request.client else "unknown"

    async def dispatch(self, request: Request, call_next):
        if request.url.path == "/health":
            return await call_next(request)

        client_ip = self._get_client_ip(request)
        now = time.time()
        window_start = now - self.window_seconds

        # Periodically prune inactive IPs to keep memory bounded under high traffic
        max_window_start = now - max(self.window_seconds, 600)
        if now - self._last_prune > 300:
            stale_ips = [
                ip for ip, timestamps in self._hits.items()
                if not timestamps or timestamps[-1] <= max_window_start
            ]
            for ip in stale_ips:
                self._hits.pop(ip, None)
            self._last_prune = now

        path = request.url.path
        is_post = request.method == "POST"
        active_window_start = window_start
        detail_msg = "Too many requests. Please slow down."
        if is_post and path.startswith("/api/v1/auth/"):
            bucket_key = f"auth:{client_ip}"
            limit = 20
        elif is_post and path.startswith("/api/v1/ai/"):
            active_window_start = now - 600
            has_bearer = request.headers.get("authorization", "").lower().startswith("bearer ")
            if has_bearer:
                bucket_key = f"ai-auth:{client_ip}"
                limit = 60
            else:
                bucket_key = f"ai-guest:{client_ip}"
                limit = 20
            detail_msg = (
                "You have reached the AI assistant limit for now. "
                "Sign in or wait a few minutes to continue."
            )
        elif is_post and path.startswith("/api/v1/storage/"):
            bucket_key = f"upload:{client_ip}"
            limit = 30
        else:
            bucket_key = client_ip
            limit = self.max_requests

        recent = [ts for ts in self._hits[bucket_key] if ts > active_window_start]
        if len(recent) >= limit:
            return JSONResponse(
                status_code=429,
                content={"detail": detail_msg},
            )
        recent.append(now)
        self._hits[bucket_key] = recent
        return await call_next(request)
