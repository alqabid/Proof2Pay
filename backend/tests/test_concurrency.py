from concurrent.futures import ThreadPoolExecutor


def test_120_concurrent_users_across_ips(client):
    """Verify 120+ simultaneous requests from distinct user IPs succeed without 429 or pool errors."""

    def hit(idx: int):
        headers = {"X-Forwarded-For": f"10.0.{idx // 250}.{(idx % 250) + 1}"}
        r_health = client.get("/health", headers=headers)
        r_projects = client.get("/api/v1/projects", headers=headers)
        r_contribs = client.get("/api/v1/contributors", headers=headers)
        return r_health.status_code, r_projects.status_code, r_contribs.status_code

    with ThreadPoolExecutor(max_workers=24) as pool:
        results = list(pool.map(hit, range(120)))

    assert len(results) == 120
    assert all(statuses == (200, 200, 200) for statuses in results)
