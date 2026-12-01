from apps.api.rate_limit import login_limiter


def bad(client, email, n=1):
    return [client.post("/auth/login", data={"username": email, "password": "mauvais"}).status_code for _ in range(n)]


def good(client, email, password):
    return client.post("/auth/login", data={"username": email, "password": password})


def test_lockout_blocks_even_the_correct_password_and_logs_once(client, make_user, db_exec, password):
    make_user("victim@test.local", "analyste")
    n = login_limiter.max_failures
    assert bad(client, "victim@test.local", n) == [401] * n

    blocked = good(client, "victim@test.local", password)
    assert blocked.status_code == 429
    assert int(blocked.headers["Retry-After"]) > 0
    bad(client, "victim@test.local", 3)  # tentatives bloquées : rien de plus dans le journal

    assert db_exec("SELECT COUNT(*) FROM audit_events WHERE action='LOGIN_FAILED'")[0][0] == n
    assert db_exec("SELECT COUNT(*) FROM audit_events WHERE action='LOGIN_LOCKED'")[0][0] == 1


def test_other_accounts_are_unaffected(client, make_user, password):
    make_user("victim@test.local", "analyste")
    make_user("other@test.local", "analyste")
    bad(client, "victim@test.local", login_limiter.max_failures)
    assert good(client, "other@test.local", password).status_code == 200


def test_unknown_accounts_are_throttled_the_same_way(client):
    n = login_limiter.max_failures
    assert bad(client, "fantome@test.local", n) == [401] * n
    assert bad(client, "fantome@test.local") == [429]


def test_success_resets_the_counter(client, make_user, password):
    make_user("victim@test.local", "analyste")
    n = login_limiter.max_failures
    assert bad(client, "victim@test.local", n - 1) == [401] * (n - 1)
    assert good(client, "victim@test.local", password).status_code == 200
    assert bad(client, "victim@test.local", n - 1) == [401] * (n - 1)
    assert good(client, "victim@test.local", password).status_code == 200


def test_email_case_variants_share_the_same_counter(client, make_user, password):
    make_user("victim@test.local", "analyste")
    n = login_limiter.max_failures
    bad(client, "victim@test.local", n - 2)
    bad(client, "VICTIM@TEST.LOCAL", 2)
    assert good(client, "victim@test.local", password).status_code == 429
