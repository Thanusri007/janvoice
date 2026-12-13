"""Pydantic request, response, and error schemas for JanVoice."""

from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


class ErrorDetail(BaseModel):
    error_code: str
    message: str
    recoverable: bool = True
    action: Optional[str] = None


class HealthResponse(BaseModel):
    status: str
    app_name: str
    version: str
    database_ready: bool


class ModelStatus(BaseModel):
    model_name: str
    model_dir: str
    installed: bool
    loaded: bool
    loading: bool
    device: str
    compute_type: str
    error: Optional[str] = None


class SystemStatusResponse(BaseModel):
    backend_ready: bool
    database_ready: bool
    speech_model: ModelStatus
    supported_languages: Dict[str, Dict[str, str]]
    categories: List[str]
    demo_notice: str


class TranscriptionResponse(BaseModel):
    transcript: str
    language: str
    language_probability: float
    duration_seconds: float
    low_confidence: bool = False


class VoiceTurnResponse(BaseModel):
    transcript: str
    detected_language: str
    language_probability: float
    conversation: "AgentTurnResponse"
    spoken_response_available: bool = False
    spoken_response_error: Optional[str] = None
    spoken_response_audio_base64: Optional[str] = None
    transcript_needs_confirmation: bool = False
    service_candidates: List[Dict[str, Any]] = []


class SessionResumeResponse(BaseModel):
    session_id: str
    language: str
    state: str
    draft: "GrievanceDraft"
    updated_at: str
    next_prompt: str


class DeleteSessionResponse(BaseModel):
    deleted: bool
    message: str


class PrivacyNoticeResponse(BaseModel):
    audio_retention: str
    transcript_retention: str
    grievance_retention: str
    deletion: str


class GrievanceDraft(BaseModel):
    complaint: Optional[str] = None
    category: Optional[str] = None
    state: Optional[str] = None
    district: Optional[str] = None
    village: Optional[str] = None
    citizen_name: Optional[str] = None
    pension_id: Optional[str] = None
    department: Optional[str] = None
    contact_number: Optional[str] = None


class AgentTurnRequest(BaseModel):
    session_id: Optional[str] = None
    language: str = Field(default="en", description="Language code, or empty for automatic speech-language detection")
    user_input: Optional[str] = None
    action: str = Field(
        default="message",
        description="One of: start, message, update_field, confirm",
    )
    field_name: Optional[str] = None
    field_value: Optional[str] = None


class AgentTurnResponse(BaseModel):
    session_id: str
    language: str
    state: str
    agent_message: str
    draft: GrievanceDraft
    missing_fields: List[str]
    suggested_categories: List[str] = []
    ready_for_confirmation: bool = False
    reference_id: Optional[str] = None
    saved_grievance: Optional[Dict[str, Any]] = None


class GrievanceRecord(BaseModel):
    reference_id: str
    session_id: str
    language: str
    complaint: str
    category: str
    state: str
    district: str
    village: str
    citizen_name: Optional[str] = None
    pension_id: Optional[str] = None
    department: Optional[str] = None
    contact_number: Optional[str] = None
    status: str
    created_at: str
    official_service_id: Optional[str] = None
    official_portal_reference: Optional[str] = None
    official_status: Optional[str] = None
    official_next_step: Optional[str] = None
    official_updated_at: Optional[str] = None
    demo_disclaimer: str = "JanVoice record only; not submitted to any government portal."


class OfficialStatusUpdate(BaseModel):
    session_id: str
    service_id: str
    portal_reference: str = Field(min_length=1, max_length=120)
    status: Literal["SUBMITTED", "IN_REVIEW", "ACTION_REQUIRED", "RESOLVED"]
    next_step: Optional[str] = Field(default=None, max_length=1000)


class OfficialTrackingRecord(BaseModel):
    official_service_id: str
    official_portal_name: str
    official_portal_url: str
    portal_reference: str
    status: str
    next_step: Optional[str] = None
    updated_at: str
    source: Literal["citizen_reported"] = "citizen_reported"


class ApplicationPacket(BaseModel):
    janvoice_reference: str
    created_at: str
    language: str
    status: str
    submission_notice: str
    packet_fields: List[Dict[str, Any]]
    services: List[Dict[str, Any]]
    official_tracking: Optional[OfficialTrackingRecord] = None
