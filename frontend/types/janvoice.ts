export type LanguageCode = "te" | "en" | "hi" | "ta" | "ml" | "gu" | "mr" | "kn";

export interface LanguageInfo {
  code: LanguageCode;
  name: string;
  native_name: string;
  bcp47: string;
}

export interface ModelStatus {
  model_name: string;
  model_dir: string;
  installed: boolean;
  loaded: boolean;
  loading: boolean;
  device: string;
  compute_type: string;
  error: string | null;
}

export interface SystemStatus {
  backend_ready: boolean;
  database_ready: boolean;
  speech_model: ModelStatus;
  supported_languages: Record<string, LanguageInfo>;
  categories: string[];
  demo_notice: string;
}

export interface TranscriptionResult {
  transcript: string;
  language: string;
  language_probability: number;
  duration_seconds: number;
  low_confidence: boolean;
}

export interface GrievanceDraft {
  complaint: string | null;
  category: string | null;
  state: string | null;
  district: string | null;
  village: string | null;
  citizen_name: string | null;
  pension_id: string | null;
  department: string | null;
  contact_number: string | null;
}

export interface AgentTurnResponse {
  session_id: string;
  language: LanguageCode;
  state: string;
  agent_message: string;
  draft: GrievanceDraft;
  missing_fields: string[];
  suggested_categories: string[];
  ready_for_confirmation: boolean;
  reference_id: string | null;
  saved_grievance: GrievanceRecord | null;
}

export interface GrievanceRecord {
  reference_id: string;
  session_id: string;
  language: string;
  complaint: string;
  category: string;
  state: string;
  district: string;
  village: string;
  citizen_name: string | null;
  pension_id: string | null;
  department: string | null;
  contact_number: string | null;
  status: string;
  created_at: string;
  official_service_id: string | null;
  official_portal_reference: string | null;
  official_status: string | null;
  official_next_step: string | null;
  official_updated_at: string | null;
  demo_disclaimer?: string;
}

export interface PortalCandidate {
  id: string;
  name: string;
  department: string;
  url: string;
  source_url: string;
  source_name: string;
  notes: string;
  route_type: string;
  verified_on: string;
  routing_confidence: string;
  submission_supported: false;
  form_prefill_supported: false;
  application_url?: string;
}

export interface ApplicationPacket {
  janvoice_reference: string;
  created_at: string;
  language: string;
  status: string;
  submission_notice: string;
  packet_fields: Array<{
    key: string;
    label: string;
    value: string;
    optional_sensitive: boolean;
    mapping_status: string;
  }>;
  services: PortalCandidate[];
  official_tracking: OfficialTrackingRecord | null;
}

export interface OfficialTrackingRecord {
  official_service_id: string;
  official_portal_name: string;
  official_portal_url: string;
  portal_reference: string;
  status: "SUBMITTED" | "IN_REVIEW" | "ACTION_REQUIRED" | "RESOLVED";
  next_step: string | null;
  updated_at: string;
  source: "citizen_reported";
}

export interface ApiErrorDetail {
  error_code: string;
  message: string;
  recoverable: boolean;
  action?: string | null;
}
