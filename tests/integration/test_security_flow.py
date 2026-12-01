import pytest

INJECTIONS = ["' OR '1'='1", "'; DROP TABLE users; --", '" OR 1=1 --', "x' UNION SELECT password_hash FROM users --"]


@pytest.mark.parametrize("payload", INJECTIONS)
def test_login_rejects_injection_and_keeps_the_tables(client, make_user, db_exec, payload):
    make_user("analyste@test.local", "analyste")
    r = client.post("/auth/login", data={"username": payload, "password": payload})
    assert r.status_code == 401
    assert db_exec("SELECT COUNT(*) FROM users")[0][0] == 1


@pytest.mark.parametrize("payload", INJECTIONS)
def test_query_filters_are_parameterized(client, make_org, make_user, auth, upload, valid_csv, db_exec, payload):
    make_user("decl.a@test.local", "declarant", make_org("BANK-A"))
    make_user("auditeur@test.local", "auditeur")
    a, aud = auth("decl.a@test.local"), auth("auditeur@test.local")
    upload(a, valid_csv)

    assert client.get("/submissions/", headers=a, params={"status_filter": payload}).json() == []
    assert client.get("/records/", headers=a, params={"period": payload}).json() == []
    assert client.get("/records/", headers=a, params={"indicator_code": payload}).json() == []
    assert client.get("/audit/events", headers=aud, params={"action": payload}).json() == []
    assert db_exec("SELECT COUNT(*) FROM financial_records")[0][0] == 3
    assert db_exec("SELECT COUNT(*) FROM users")[0][0] == 2


def test_typed_parameters_are_validated(client, make_org, make_user, auth):
    make_user("decl.a@test.local", "declarant", make_org("BANK-A"))
    a = auth("decl.a@test.local")
    assert client.get("/submissions/pas-un-uuid", headers=a).status_code == 422
    assert client.get("/records/", headers=a, params={"organization_id": "x' OR 1=1"}).status_code == 422
