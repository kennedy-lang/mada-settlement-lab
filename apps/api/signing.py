"""Signature HMAC-SHA256 de documents (accusé de réception, rapport d'audit).

Une sous-clé distincte par usage est dérivée de la clé maîtresse : un accusé ne peut pas être
présenté comme un rapport. La vérification exige la clé : seule la plateforme peut la faire.
"""
import hashlib
import hmac

from .audit_chain import canonical_json


def derive_key(master: str, purpose: str) -> bytes:
    return hmac.new(master.encode("utf-8"), ("msl:" + purpose).encode("utf-8"), hashlib.sha256).digest()


def sign_document(master: str, purpose: str, document: dict) -> dict:
    mac = hmac.new(derive_key(master, purpose), canonical_json(document).encode("utf-8"), hashlib.sha256)
    return {"algorithm": "HMAC-SHA256", "purpose": purpose, "value": mac.hexdigest()}


def verify_document(master: str, purpose: str, document: dict, signature_value: str) -> bool:
    expected = sign_document(master, purpose, document)["value"]
    return hmac.compare_digest(expected.encode("utf-8"), str(signature_value).encode("utf-8"))
