from types import SimpleNamespace

import pytest

from apps.api import seed_demo


def test_refuses_outside_dev(monkeypatch):
    monkeypatch.setattr(seed_demo, "get_settings", lambda: SimpleNamespace(APP_ENV="prod"))
    with pytest.raises(SystemExit):
        seed_demo.ensure_dev()


def test_allows_dev(monkeypatch):
    monkeypatch.setattr(seed_demo, "get_settings", lambda: SimpleNamespace(APP_ENV="dev"))
    seed_demo.ensure_dev()


def test_rejects_a_short_password(monkeypatch):
    monkeypatch.setenv("DEMO_PASSWORD", "court")
    with pytest.raises(SystemExit):
        seed_demo.pick_password()


def test_random_password_is_long_enough(monkeypatch):
    monkeypatch.delenv("DEMO_PASSWORD", raising=False)
    assert len(seed_demo.pick_password()) >= 12
