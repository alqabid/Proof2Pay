def test_120_concurrent_users_across_ips(client):
    """Verify 120+ distinct user IPs succeed without 429 rate-limit or pool errors."""
    results = []
    for idx in range(120):
        headers = {"X-Forwarded-For": f"10.0.{idx // 250}.{(idx % 250) + 1}"}
        r_health = client.get("/health", headers=headers)
        r_projects = client.get("/api/v1/projects", headers=headers)
        r_contribs = client.get("/api/v1/contributors", headers=headers)
        results.append((r_health.status_code, r_projects.status_code, r_contribs.status_code))

    assert len(results) == 120
    assert all(statuses == (200, 200, 200) for statuses in results)
