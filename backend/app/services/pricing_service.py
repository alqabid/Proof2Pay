from app.schemas.ai import BudgetEstimateOut
from app.utils.market_config import get_market_config

# Reviewed baseline service ranges in USD equivalent before market adjustment.
SERVICE_BASE_RANGES_USD: dict[str, tuple[float, float]] = {
    # Flyers, Posters, Graphics & Brand
    "Campaign Flyer Design": (25.0, 80.0),
    "Poster & Banner Design": (25.0, 85.0),
    "Print & Social Media Size Adaptations": (15.0, 45.0),
    "Logo Design": (40.0, 120.0),
    "Brand Identity Design": (120.0, 280.0),
    "Signage & Environmental Graphics": (120.0, 300.0),
    "Packaging & Label Design": (80.0, 220.0),
    "Pitch Deck & Presentation Design": (60.0, 180.0),
    "UI/UX Design": (100.0, 280.0),
    "3D & Architectural Rendering": (100.0, 320.0),
    # Video, Photo & Audio
    "Video Editing & Reels": (50.0, 180.0),
    "Motion Graphics & Animation": (90.0, 260.0),
    "Product Photography": (70.0, 200.0),
    "Photography & Visual Shoot": (70.0, 220.0),
    "Voiceover & Audio Editing": (30.0, 100.0),
    # Writing & Translation
    "Copywriting & Content Writing": (35.0, 140.0),
    "Business Plan & Proposal Writing": (80.0, 240.0),
    "Translation & Transcription": (30.0, 110.0),
    "CV & Profile Writing": (25.0, 75.0),
    # Web, Mobile & Software
    "Landing Page Development": (100.0, 260.0),
    "Website Development": (200.0, 480.0),
    "E-commerce Development": (280.0, 680.0),
    "Mobile App Development": (300.0, 800.0),
    "Web & Software Development": (220.0, 600.0),
    "Website Bug Fix & Maintenance": (40.0, 140.0),
    "Database Development": (200.0, 500.0),
    "WhatsApp Bot & Automation": (90.0, 260.0),
    # Marketing & Growth
    "Social Media Management": (80.0, 220.0),
    "Digital Marketing": (100.0, 280.0),
    "Paid Ads Campaign Setup": (70.0, 200.0),
    "SEO Optimization": (80.0, 220.0),
    # Business, Finance & Admin
    "Data Analysis": (100.0, 300.0),
    "Bookkeeping & Accounting Setup": (60.0, 220.0),
    "Virtual Assistance & Data Entry": (40.0, 140.0),
    "Market Research": (60.0, 180.0),
}

KEYWORD_PRICE_FALLBACKS: list[tuple[tuple[str, ...], tuple[float, float]]] = [
    (("flyer", "handbill", "poster", "banner", "brochure", "invitation", "leaflet"), (25.0, 80.0)),
    (("logo", "monogram", "wordmark"), (40.0, 120.0)),
    (("rebrand", "brand identity", "brand guide", "visual identity"), (120.0, 280.0)),
    (("signage", "billboard", "canopy"), (120.0, 300.0)),
    (("packaging", "label", "box design"), (80.0, 220.0)),
    (("pitch deck", "presentation", "slides", "company profile"), (60.0, 180.0)),
    (("ui/ux", "figma", "wireframe", "prototype"), (100.0, 280.0)),
    (("3d", "cad", "render", "floor plan", "architecture", "interior"), (100.0, 320.0)),
    (("video", "reel", "youtube", "tiktok edit"), (50.0, 180.0)),
    (("animation", "motion graphic", "explainer"), (90.0, 260.0)),
    (("photo", "shoot", "lookbook"), (70.0, 200.0)),
    (("voiceover", "audio", "podcast", "jingle"), (30.0, 100.0)),
    (("translat", "transcrib", "subtitle"), (30.0, 110.0)),
    (("cv", "resume", "cover letter"), (25.0, 75.0)),
    (("business plan", "grant", "proposal"), (80.0, 240.0)),
    (("copywrit", "article", "blog", "content writ", "script", "ebook"), (35.0, 140.0)),
    (("bug", "fix", "maintenance", "speed"), (40.0, 140.0)),
    (("landing page", "one page"), (100.0, 260.0)),
    (("e-commerce", "ecommerce", "online store", "shop"), (280.0, 680.0)),
    (("mobile app", "android", "ios"), (300.0, 800.0)),
    (("bot", "whatsapp automation", "chatbot", "automate"), (90.0, 260.0)),
    (("website", "web", "portal"), (200.0, 480.0)),
    (("software", "inventory", "system", "dashboard", "database", "pos", "crm"), (220.0, 560.0)),
    (("seo",), (80.0, 220.0)),
    (("paid ad", "facebook ad", "google ad", "ad campaign"), (70.0, 200.0)),
    (("social media", "instagram", "tiktok"), (80.0, 220.0)),
    (("marketing", "growth", "promotion", "lead"), (100.0, 280.0)),
    (("bookkeep", "account", "tax", "payroll"), (60.0, 220.0)),
    (("data analy", "power bi", "excel", "spreadsheet", "financial"), (100.0, 300.0)),
    (("virtual assist", "data entry", "admin", "support"), (40.0, 140.0)),
    (("research", "survey"), (60.0, 180.0)),
]


def _match_service_range(service_name: str) -> tuple[float, float] | None:
    if service_name in SERVICE_BASE_RANGES_USD:
        return SERVICE_BASE_RANGES_USD[service_name]
    low = service_name.lower()
    for keys, rng in KEYWORD_PRICE_FALLBACKS:
        if any(k in low for k in keys):
            return rng
    return None


class PricingIntelligenceService:
    """Data-driven pricing estimator; matches known services or keyword benchmarks."""

    @staticmethod
    def estimate_budget(
        services: list[str],
        country: str,
        currency: str | None = None,
        user_budget: float | None = None,
        has_missing_info: bool = False,
    ) -> BudgetEstimateOut:
        market = get_market_config(country)
        target_currency = currency or "USD"

        if user_budget is not None and user_budget > 0:
            return BudgetEstimateOut(
                minimum=round(user_budget * 0.85, 2),
                maximum=round(user_budget, 2),
                currency=target_currency,
                source_type="user_provided_budget",
                confidence="medium",
                factors=[
                    f"Based on client-provided budget in {market.country}",
                    "Final price agreed directly with selected contributor",
                ],
            )

        matched_ranges: list[tuple[float, float]] = []
        for s in services:
            rng = _match_service_range(s)
            if rng is not None:
                matched_ranges.append(rng)

        if not matched_ranges:
            return BudgetEstimateOut(
                minimum=None,
                maximum=None,
                currency=target_currency,
                source_type="unknown_pricing",
                confidence="insufficient_market_data",
                factors=[
                    f"No verified baseline range for requested services in {market.country}",
                    "Clarify scope or enter your target budget",
                ],
            )

        raw_min = sum(r[0] for r in matched_ranges) * market.pricing_multiplier
        raw_max = sum(r[1] for r in matched_ranges) * market.pricing_multiplier
        bundle_factor = 0.85 if len(matched_ranges) > 1 else 1.0

        return BudgetEstimateOut(
            minimum=round(raw_min * bundle_factor, 0),
            maximum=round(raw_max * bundle_factor, 0),
            currency=target_currency,
            source_type="indicative_estimate",
            confidence="low" if has_missing_info else "medium",
            factors=[
                f"Country benchmark: {market.country} (multiplier {market.pricing_multiplier}x)",
                f"Includes {len(matched_ranges)} recognised service(s)",
                "Indicative estimate only, not a guaranteed quote",
            ],
        )
