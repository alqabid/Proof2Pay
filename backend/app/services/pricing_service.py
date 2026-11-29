from app.schemas.ai import BudgetEstimateOut
from app.utils.market_config import get_market_config

# Manually reviewed baseline service ranges in USD equivalent before market adjustment.
SERVICE_BASE_RANGES_USD: dict[str, tuple[float, float]] = {
    "Brand Identity Design": (120.0, 280.0),
    "Website Development": (200.0, 480.0),
    "E-commerce Development": (300.0, 700.0),
    "Social Media Management": (100.0, 240.0),
    "Digital Marketing": (120.0, 300.0),
    "Product Photography": (80.0, 200.0),
    "Database Development": (220.0, 520.0),
    "Data Analysis": (150.0, 380.0),
}


class PricingIntelligenceService:
    """Data-driven pricing estimator; never fabricates unsupported market prices."""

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

        matched_ranges = [
            SERVICE_BASE_RANGES_USD[s] for s in services if s in SERVICE_BASE_RANGES_USD
        ]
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
        # Bundle discount when multiple complementary services are combined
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
                "Indicative estimate only — not a guaranteed quote",
            ],
        )
