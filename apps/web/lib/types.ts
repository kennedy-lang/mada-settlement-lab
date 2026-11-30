export type Submission = {
  id: string;
  filename: string;
  status: string;
  organization_id: string | null;
  received_at: string;
};

export type SubmissionDetail = Submission & {
  checksum: string;
  processed_at: string | null;
};

export type ValidationErrorRow = {
  row_number: number;
  field: string | null;
  rule_code: string;
  message: string;
};

export type ErrorsReport = {
  submission_id: string;
  error_count: number;
  errors: ValidationErrorRow[];
};

export type Quality = {
  submission_id: string;
  status: string;
  conforme: boolean;
  anomalies: number;
  anomalies_par_regle: Record<string, number>;
};

export type UploadResult = {
  id: string;
  filename: string;
  checksum: string;
  status: string;
  error_count: number;
  errors_preview: ValidationErrorRow[];
  records_consolidated: number;
};

export type Overview = {
  scope: string;
  by_status: Record<string, number>;
  total: number;
  rejection_rate_pct: number | null;
  records_total: number;
  top_rules: { rule_code: string; count: number }[];
};

export type RecordRow = {
  submission_id: string;
  organization_id: string;
  row_number: number;
  period: string;
  indicator_code: string;
  amount: string;
  currency: string;
};

export type SummaryRow = {
  period: string;
  indicator_code: string;
  currency: string;
  lines: number;
  total: string | null;
  average: string;
};

export type Org = { id: string; code: string; name: string; status: string };

export type AdminUser = {
  id: string;
  email: string;
  full_name: string;
  role: string;
  active: boolean;
  organization_id: string | null;
  created_at: string;
};

export type AuditEvent = {
  seq: number;
  timestamp: string;
  actor_id: string | null;
  action: string;
  resource_type: string;
  resource_id: string | null;
  outcome: string;
  payload: unknown;
  event_hash: string;
};

export type Head = { seq: number; event_hash: string; timestamp?: string };

export type VerifyResult = {
  ok: boolean;
  count: number;
  break_seq: number | null;
  reason: string | null;
  detail: string | null;
  head_seq: number;
  head_hash: string;
  duration_s: number;
};
