from types import SimpleNamespace

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

from apps.api.main import app
from apps.api.security import READ_ALL_ROLES, require_role

client = TestClient(app)


@pytest.mark.parametrize("url", ["/stats/overview", "/organizations/", "/admin/users"])
def test_new_endpoints_require_token(url):
    assert client.get(url).status_code == 401


def test_declarant_cannot_list_users():
    checker = require_role("admin")
    with pytest.raises(HTTPException) as exc:
        checker(user=SimpleNamespace(role="declarant"))
    assert exc.value.status_code == 403


def test_declarant_cannot_list_organizations():
    checker = require_role(*READ_ALL_ROLES)
    with pytest.raises(HTTPException) as exc:
        checker(user=SimpleNamespace(role="declarant"))
    assert exc.value.status_code == 403
