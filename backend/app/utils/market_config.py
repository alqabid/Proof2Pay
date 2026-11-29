from dataclasses import dataclass


@dataclass(frozen=True)
class CountryMarketConfig:
    country: str
    currency: str
    pricing_multiplier: float
    payment_providers: tuple[str, ...]


AFRICAN_MARKETS: dict[str, CountryMarketConfig] = {
    "ghana": CountryMarketConfig("Ghana", "GHS", 1.0, ("paystack", "hubtel", "flutterwave")),
    "nigeria": CountryMarketConfig("Nigeria", "NGN", 1.05, ("paystack", "flutterwave")),
    "kenya": CountryMarketConfig("Kenya", "KES", 1.1, ("flutterwave", "paystack")),
    "south africa": CountryMarketConfig("South Africa", "ZAR", 1.35, ("paystack", "flutterwave")),
    "rwanda": CountryMarketConfig("Rwanda", "RWF", 1.0, ("flutterwave",)),
    "uganda": CountryMarketConfig("Uganda", "UGX", 0.95, ("flutterwave",)),
    "tanzania": CountryMarketConfig("Tanzania", "TZS", 0.95, ("flutterwave",)),
}


def get_market_config(country: str) -> CountryMarketConfig:
    return AFRICAN_MARKETS.get(
        country.strip().lower(),
        CountryMarketConfig(country=country, currency="USD", pricing_multiplier=1.0, payment_providers=("flutterwave",)),
    )
