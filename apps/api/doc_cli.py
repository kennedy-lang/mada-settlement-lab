"""Vérification hors ligne d'un document signé (accusé de réception ou rapport d'audit).

  python -m apps.api.doc_cli verify chemin/fichier.json

Codes de sortie : 0 = signature valide, 1 = signature invalide, 2 = erreur d'usage.
"""
import argparse
import json
import sys
from pathlib import Path

from .audit import get_key
from .signing import verify_document

KINDS = (("receipt", "receipt-v1"), ("report", "audit-report-v1"))
MAX_BYTES = 20 * 1024 * 1024


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(prog="doc_cli", description="Verification d'un document signe")
    sub = parser.add_subparsers(dest="cmd", required=True)
    v = sub.add_parser("verify", help="verifie la signature d'un fichier JSON")
    v.add_argument("path")
    args = parser.parse_args(argv)

    path = Path(args.path)
    try:
        if path.stat().st_size > MAX_BYTES:
            raise ValueError("fichier trop volumineux")
        data = json.loads(path.read_text(encoding="utf-8-sig"))
    except (OSError, ValueError) as exc:
        print(f"[ERREUR] lecture impossible : {exc}", file=sys.stderr)
        return 2
    if not isinstance(data, dict) or not isinstance(data.get("signature"), dict):
        print("[ERREUR] structure inconnue (attendu : receipt ou report, et signature)", file=sys.stderr)
        return 2

    for field, purpose in KINDS:
        if isinstance(data.get(field), dict):
            if verify_document(get_key(), purpose, data[field], str(data["signature"].get("value", ""))):
                print(f"[OK] {field} : signature valide")
                return 0
            print(f"[ALERTE] {field} : signature invalide (document modifie ou autre cle)")
            return 1
    print("[ERREUR] structure inconnue (attendu : receipt ou report, et signature)", file=sys.stderr)
    return 2


if __name__ == "__main__":
    sys.exit(main())
