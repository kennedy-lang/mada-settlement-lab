"""Construction de l'accusé de réception (document pur, sans accès base)."""
from .audit_chain import iso_utc

RECEIPT_PURPOSE = "receipt-v1"
PLATFORM = "Mada Settlement Lab (projet académique, données fictives)"


def build_receipt(*, submission, organization_code, records_count, issued_at) -> dict:
    return {
        "receipt_version": 1,
        "platform": PLATFORM,
        "submission_id": str(submission.id),
        "organization_code": organization_code,
        "filename": submission.filename,
        "checksum_sha256": submission.checksum,
        "status": submission.status,
        "received_at": iso_utc(submission.received_at),
        "processed_at": None if submission.processed_at is None else iso_utc(submission.processed_at),
        "records_consolidated": int(records_count),
        "issued_at": iso_utc(issued_at),
    }
