import importlib.util
from pathlib import Path

import pytest


def load_module():
    path = Path(__file__).resolve().parents[2] / "scripts" / "init_env.py"
    spec = importlib.util.spec_from_file_location("init_env", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def read(path: Path) -> dict[str, str]:
    out = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        if "=" in line and not line.startswith("#"):
            key, value = line.split("=", 1)
            out[key] = value
    return out


@pytest.fixture
def workdir(tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    return tmp_path


def test_creates_random_secrets_and_a_consistent_database_url(workdir):
    load_module().main([])
    env = read(workdir / ".env")
    assert len(env["JWT_SECRET_KEY"]) >= 40
    assert len(env["AUDIT_HMAC_KEY"]) >= 40
    assert env["POSTGRES_PASSWORD"] in env["DATABASE_URL"]
    assert "change-me" not in "".join(env.values())


def test_never_overwrites_existing_values(workdir):
    (workdir / ".env").write_text("POSTGRES_PASSWORD=garde-moi\nAUDIT_HMAC_KEY=garde-aussi\n", encoding="utf-8")
    load_module().main([])
    env = read(workdir / ".env")
    assert env["POSTGRES_PASSWORD"] == "garde-moi"
    assert env["AUDIT_HMAC_KEY"] == "garde-aussi"


def test_postgres_password_is_taken_from_existing_database_url(workdir):
    (workdir / ".env").write_text("DATABASE_URL=postgresql+psycopg://msl:ancien@127.0.0.1:5433/msl\n", encoding="utf-8")
    load_module().main([])
    assert read(workdir / ".env")["POSTGRES_PASSWORD"] == "ancien"


def test_keep_dev_values_restores_historic_minio_credentials(workdir):
    load_module().main(["--keep-dev-values"])
    env = read(workdir / ".env")
    assert env["MINIO_ROOT_USER"] == "minioadmin"
    assert env["MINIO_ROOT_PASSWORD"] == "minioadmin"


def test_rotate_changes_secrets_but_never_the_audit_key(workdir):
    mod = load_module()
    mod.main([])
    before = read(workdir / ".env")
    mod.main(["--rotate"])
    after = read(workdir / ".env")
    for key in ("POSTGRES_PASSWORD", "MINIO_ROOT_PASSWORD", "JWT_SECRET_KEY"):
        assert after[key] != before[key]
    assert after["AUDIT_HMAC_KEY"] == before["AUDIT_HMAC_KEY"]
    assert after["POSTGRES_PASSWORD"] in after["DATABASE_URL"]


def test_placeholders_from_the_example_file_are_replaced(workdir):
    (workdir / ".env.example").write_text("JWT_SECRET_KEY=change-me\nPOSTGRES_USER=msl\n", encoding="utf-8")
    load_module().main([])
    assert read(workdir / ".env")["JWT_SECRET_KEY"] != "change-me"


def test_secret_values_are_never_printed(workdir, capsys):
    load_module().main([])
    out = capsys.readouterr().out
    for value in read(workdir / ".env").values():
        if len(value) >= 20:
            assert value not in out
