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
