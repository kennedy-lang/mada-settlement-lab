"""Export CSV du journal d'audit, protégé contre l'injection de formules."""
import csv
import io

from .audit_chain import iso_utc

CSV_COLUMNS = ["seq", "timestamp", "actor_id", "action", "resource_type", "resource_id",
               "outcome", "payload", "event_hash"]
_DANGEROUS = ("=", "+", "-", "@", "\t", "\r")


def csv_safe(value):
    """Neutralise l'injection de formules (Excel, LibreOffice) dans une cellule texte."""
    if isinstance(value, str) and value.startswith(_DANGEROUS):
        return "'" + value
    return value


def events_to_csv(events) -> str:
    buf = io.StringIO()
    writer = csv.writer(buf, lineterminator="\r\n")
    writer.writerow(CSV_COLUMNS)
    for e in events:
        writer.writerow([csv_safe(v) for v in (
            e.seq, iso_utc(e.timestamp), "" if e.actor_id is None else str(e.actor_id), e.action,
            e.resource_type, e.resource_id or "", e.outcome, e.payload, e.event_hash,
        )])
    return buf.getvalue()
