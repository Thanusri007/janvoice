"""FastAPI route definitions for JanVoice."""

import base64
import shutil
import tempfile
import uuid
from pathlib import Path
from typing import Optional

from starlette.concurrency import run_in_threadpool
from fastapi import APIRouter, File, Form, Response, UploadFile
from pydantic import BaseModel

from app.agent.engine import grievance_agent
from app.agent.prompts import get_prompt
from app.agent.tools import ask_next_question, validate_grievance
from app.agent.tools import classify_grievance, track_grievance, transcribe_audio
from app.agent.service_directory import discover_services, get_service
from app.config import CIVIC_CATEGORIES, SUPPORTED_LANGUAGES, settings
from app.database.db import (
    check_db_health, delete_session, get_session, get_grievance_by_reference,
    update_official_tracking,
)
from app.schemas.models import (
    AgentTurnRequest,
    AgentTurnResponse,
    GrievanceRecord,
    HealthResponse,
    SystemStatusResponse,
    TranscriptionResponse,
    VoiceTurnResponse,
    SessionResumeResponse,
    DeleteSessionResponse,
    PrivacyNoticeResponse,
    ApplicationPacket,
    OfficialStatusUpdate,
    OfficialTrackingRecord,
)
from app.speech.transcriber import speech_engine
from app.speech.tts import tts_engine
from app.utils.errors import JanVoiceError

router = APIRouter()


@router.get("/api/privacy", response_model=PrivacyNoticeResponse)
def privacy_notice() -> PrivacyNoticeResponse:
    """Explain the active deployment's voice and grievance data handling."""
    if settings.database_backend.lower() == "firestore":
        return PrivacyNoticeResponse(
            audio_retention="Audio is temporarily processed for transcription and deleted after the request.",
            transcript_retention="With your consent, transcripts and draft details are stored in your JanVoice account in Firebase until you delete the session.",
            grievance_retention="With your consent, grievance details and optional pension/member ID are stored in your JanVoice account. They are not sent to a government service. Firebase encrypts stored data at rest; JanVoice does not add field-level encryption.",
            deletion="Use Delete session to remove its transcript, draft, grievance, optional pension/member ID, and citizen-entered portal tracking details from JanVoice storage.",
        )
    return PrivacyNoticeResponse(
        audio_retention="Audio is written to a temporary local file for transcription and deleted after processing.",
        transcript_retention="Transcripts and draft fields are stored in the local JanVoice SQLite database until deleted. JanVoice does not encrypt these records at the application layer.",
        grievance_retention="Names, optional pension/member IDs, and confirmed grievance details remain in local SQLite; they are not sent to a government service and are not encrypted by JanVoice.",
        deletion="Use DELETE /api/sessions/{session_id} to remove the session, transcript history, local grievance, optional pension/member ID, and citizen-entered portal tracking details.",
    )


@router.get("/api/places")
def suggest_places(language: str, text: str, field: str, state: str = "", district: str = ""):
    from app.agent.places import candidates
    return {"names": candidates(language, text[:120], field, state, district)}


@router.get("/api/services/discover")
def services_discover(category: Optional[str] = None, state: Optional[str] = None, complaint: Optional[str] = None):
    """Return candidate official resources with source links; this does not submit a grievance."""
    if complaint:
        category, _ = classify_grievance(complaint)
    return {"services": discover_services(category=category, state=state), "submission_supported": False}


@router.get("/api/sessions/{session_id}", response_model=SessionResumeResponse)
def resume_session(session_id: str) -> SessionResumeResponse:
    """Retrieve a saved draft and next prompt so the client can resume after interruption."""
    session = get_session(session_id)
    if not session:
        raise JanVoiceError(error_code="AGENT_SESSION_NOT_FOUND", message="Conversation session not found.", status_code=404, recoverable=True)
    draft = session["draft"]
    if session["state"] == "AWAITING_CONFIRMATION":
        prompt = get_prompt(session["language"], "review")
    else:
        _, prompt = ask_next_question(session["language"], validate_grievance(draft), draft)
    return SessionResumeResponse(session_id=session_id, language=session["language"], state=session["state"], draft=draft, updated_at=session["updated_at"], next_prompt=prompt)


@router.delete("/api/sessions/{session_id}", response_model=DeleteSessionResponse)
def remove_session(session_id: str) -> DeleteSessionResponse:
    deleted = delete_session(session_id)
    if not deleted:
        raise JanVoiceError(error_code="AGENT_SESSION_NOT_FOUND", message="Conversation session not found.", status_code=404, recoverable=True)
    return DeleteSessionResponse(deleted=True, message="Local session data and any associated grievance were deleted.")


@router.get("/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    """Basic application and database health check (does not claim AI is ready)."""
    return HealthResponse(
        status="ok",
        app_name=settings.app_name,
        version=settings.app_version,
        database_ready=check_db_health(),
    )


@router.get("/api/system/status", response_model=SystemStatusResponse)
def system_status() -> SystemStatusResponse:
    """Honest, detailed status of backend storage and the speech models."""
    storage_name = "Firebase Firestore" if settings.database_backend.lower() == "firestore" else "local SQLite"
    return SystemStatusResponse(
        backend_ready=True,
        database_ready=check_db_health(),
        speech_model=speech_engine.get_status(),
        supported_languages=SUPPORTED_LANGUAGES,
        categories=CIVIC_CATEGORIES,
        demo_notice=(
            f"JanVoice records are saved in {storage_name}; official government submission is completed by the citizen on the linked portal."
        ),
    )


@router.post("/api/speech/transcribe", response_model=TranscriptionResponse)
async def transcribe_speech(
    audio: UploadFile = File(...),
    language: Optional[str] = Form(default=None),
) -> TranscriptionResponse:
    """Validate uploaded audio and transcribe it locally using faster-whisper."""
    content_type = (audio.content_type or "").split(";")[0].strip().lower()
    if content_type and not any(
        content_type.startswith(prefix) for prefix in settings.allowed_audio_mime_prefixes
    ):
        raise JanVoiceError(
            error_code="UNSUPPORTED_AUDIO_FORMAT",
            message=f"Unsupported audio format: {content_type}.",
            status_code=415,
            recoverable=True,
        )

    suffix = ".webm"
    if "wav" in content_type:
        suffix = ".wav"
    elif "ogg" in content_type:
        suffix = ".ogg"
    elif "mp4" in content_type:
        suffix = ".mp4"
    elif "mpeg" in content_type or "mp3" in content_type:
        suffix = ".mp3"

    temp_dir = Path(tempfile.gettempdir()) / "janvoice_audio"
    temp_dir.mkdir(parents=True, exist_ok=True)
    safe_path = temp_dir / f"{uuid.uuid4().hex}{suffix}"

    try:
        total_bytes = 0
        with safe_path.open("wb") as out_file:
            while True:
                chunk = await audio.read(65536)
                if not chunk:
                    break
                total_bytes += len(chunk)
                if total_bytes > settings.max_audio_size_bytes:
                    raise JanVoiceError(
                        error_code="AUDIO_TOO_LARGE",
                        message="Audio recording exceeds the 15 MB limit. Please record a shorter message.",
                        status_code=413,
                        recoverable=True,
                    )
                out_file.write(chunk)

        if total_bytes < settings.min_audio_size_bytes:
            raise JanVoiceError(
                error_code="AUDIO_EMPTY",
                message="The recorded audio is empty. Please speak clearly and try again.",
                status_code=400,
                recoverable=True,
            )

        result = await run_in_threadpool(transcribe_audio, safe_path, language=language)
        return TranscriptionResponse(**result)
    finally:
        await audio.close()
        if safe_path.exists():
            try:
                safe_path.unlink()
            except OSError:
                pass


class TTSRequest(BaseModel):
    text: str
    language: str


@router.post("/api/speech/tts")
def synthesize_speech(request: TTSRequest) -> Response:
    """Synthesize supported Indian-language text to WAV using local Piper TTS."""
    wav_bytes = tts_engine.synthesize_wav(request.text, request.language)
    return Response(content=wav_bytes, media_type="audio/wav")


@router.post("/api/voice/turn", response_model=VoiceTurnResponse)
async def voice_turn(
    audio: UploadFile = File(...),
    session_id: Optional[str] = Form(default=None),
    language: Optional[str] = Form(default=None),
) -> VoiceTurnResponse:
    """Audio → local transcription/detection → grievance agent → optional local TTS."""
    transcript_result: Optional[dict] = None
    # Reuse the same upload validation, temporary-file lifecycle, and transcription path.
    content_type = (audio.content_type or "").split(";")[0].strip().lower()
    suffix = ".webm"
    if "wav" in content_type: suffix = ".wav"
    elif "ogg" in content_type: suffix = ".ogg"
    elif "mp4" in content_type: suffix = ".mp4"
    elif "mpeg" in content_type or "mp3" in content_type: suffix = ".mp3"
    temp_dir = Path(tempfile.gettempdir()) / "janvoice_audio"
    temp_dir.mkdir(parents=True, exist_ok=True)
    safe_path = temp_dir / f"{uuid.uuid4().hex}{suffix}"
    try:
        total_bytes = 0
        with safe_path.open("wb") as out_file:
            while True:
                chunk = await audio.read(65536)
                if not chunk: break
                total_bytes += len(chunk)
                if total_bytes > settings.max_audio_size_bytes:
                    raise JanVoiceError(error_code="AUDIO_TOO_LARGE", message="Audio recording exceeds the 15 MB limit.", status_code=413, recoverable=True)
                out_file.write(chunk)
        if content_type and not any(content_type.startswith(p) for p in settings.allowed_audio_mime_prefixes):
            raise JanVoiceError(error_code="UNSUPPORTED_AUDIO_FORMAT", message=f"Unsupported audio format: {content_type}.", status_code=415, recoverable=True)
        transcript_result = await run_in_threadpool(transcribe_audio, safe_path, language=language or None)
    finally:
        await audio.close()
        if safe_path.exists():
            try: safe_path.unlink()
            except OSError: pass

    if transcript_result.get("low_confidence"):
        raise JanVoiceError(
            error_code="TRANSCRIPT_REVIEW_REQUIRED",
            message="Please repeat or review this transcript before continuing.",
            action=transcript_result["transcript"],
            status_code=422,
            recoverable=True,
        )

    detected = transcript_result["language"]
    conversation_language = detected if detected in SUPPORTED_LANGUAGES else (language if language in SUPPORTED_LANGUAGES else "en")
    if session_id:
        previous = get_session(session_id)
        spoken = transcript_result["transcript"].strip().casefold().strip(" .,!?")
        affirmations = {"confirm", "yes", "save", "submit", "అవును", "నిర్ధారించండి", "हाँ", "पुष्टि करें", "ஆம்", "உறுதி செய்", "ಹೌದು", "ದೃಢೀಕರಿಸಿ", "હા", "पुष्टी करा"}
        if previous and previous["state"] == "AWAITING_CONFIRMATION" and spoken in affirmations:
            conversation = grievance_agent.process_turn(AgentTurnRequest(
                session_id=session_id, language=conversation_language, action="confirm",
            ))
        else:
            conversation = grievance_agent.process_turn(AgentTurnRequest(
                session_id=session_id, language=conversation_language,
                user_input=transcript_result["transcript"], action="message",
            ))
    else:
        started = grievance_agent.process_turn(AgentTurnRequest(language=conversation_language, action="start"))
        conversation = grievance_agent.process_turn(AgentTurnRequest(
            session_id=started.session_id, language=conversation_language,
            user_input=transcript_result["transcript"], action="message",
        ))
    audio_b64 = None
    spoken_error = None
    try:
        audio_b64 = base64.b64encode(tts_engine.synthesize_wav(conversation.agent_message, conversation_language)).decode("ascii")
    except JanVoiceError as exc:
        spoken_error = exc.message
    service_candidates = discover_services(
        category=conversation.draft.category, state=conversation.draft.state,
    ) if conversation.draft.category else []
    return VoiceTurnResponse(
        transcript=transcript_result["transcript"], detected_language=detected,
        language_probability=transcript_result["language_probability"], conversation=conversation,
        spoken_response_available=audio_b64 is not None, spoken_response_error=spoken_error,
        spoken_response_audio_base64=audio_b64,
        transcript_needs_confirmation=transcript_result.get("low_confidence", False),
        service_candidates=service_candidates,
    )


@router.post("/api/agent/turn", response_model=AgentTurnResponse)
def agent_turn(request: AgentTurnRequest) -> AgentTurnResponse:
    """Process one turn of the stateful JanVoice grievance agent."""
    return grievance_agent.process_turn(request)


@router.get("/api/grievances/{reference_id}", response_model=GrievanceRecord)
def get_grievance(reference_id: str) -> GrievanceRecord:
    """Look up a saved JanVoice grievance by its reference ID."""
    record = track_grievance(reference_id)
    if not record:
        raise JanVoiceError(
            error_code="GRIEVANCE_NOT_FOUND",
            message=f"No grievance found for reference ID '{reference_id}'.",
            status_code=404,
            recoverable=True,
        )
    return GrievanceRecord(**record)


@router.get("/api/grievances/{reference_id}/application-packet", response_model=ApplicationPacket)
def application_packet(reference_id: str) -> ApplicationPacket:
    """Prepare a structured local handoff reference; it is not a government form submission."""
    record = get_grievance_by_reference(reference_id)
    if not record:
        raise JanVoiceError(
            error_code="GRIEVANCE_NOT_FOUND",
            message=f"No grievance found for reference ID '{reference_id}'.",
            status_code=404,
            recoverable=True,
        )
    labels = [
        ("citizen_name", "Applicant name", False),
        ("complaint", "Complaint description", False),
        ("category", "Issue category", False),
        ("state", "State or union territory", False),
        ("district", "District", False),
        ("village", "Village, town, or ward", False),
        ("pension_id", "Pension or member ID", True),
    ]
    fields = [
        {
            "key": key,
            "label": label,
            "value": record.get(key) or "",
            "optional_sensitive": sensitive,
            "mapping_status": "reference only; portal form mapping is not verified",
        }
        for key, label, sensitive in labels
    ]
    return ApplicationPacket(
        janvoice_reference=record["reference_id"],
        created_at=record["created_at"],
        language=record["language"],
        status=record["status"],
        submission_notice=(
            "This is a JanVoice-prepared reference packet, not a government application. "
            "Choose the route that matches your scheme, transfer the details yourself, "
            "review the official form, and submit it on the government portal. "
            "JanVoice does not fill or submit portal forms."
        ),
        packet_fields=fields,
        services=discover_services(category=record["category"], state=record["state"]),
        official_tracking=_tracking_view(record),
    )


def _tracking_view(record: dict) -> Optional[OfficialTrackingRecord]:
    service = get_service(record.get("official_service_id") or "")
    if not service or not record.get("official_portal_reference"):
        return None
    return OfficialTrackingRecord(
        official_service_id=str(service["id"]),
        official_portal_name=str(service["name"]),
        official_portal_url=str(service["url"]),
        portal_reference=record["official_portal_reference"],
        status=record.get("official_status") or "SUBMITTED",
        next_step=record.get("official_next_step"),
        updated_at=record.get("official_updated_at") or record["created_at"],
    )


@router.put("/api/grievances/{reference_id}/official-tracking", response_model=OfficialTrackingRecord)
def save_official_tracking(reference_id: str, request: OfficialStatusUpdate) -> OfficialTrackingRecord:
    """Save portal receipt/status details entered by the citizen after filing themselves."""
    record = get_grievance_by_reference(reference_id)
    if not record:
        raise JanVoiceError(
            error_code="GRIEVANCE_NOT_FOUND",
            message="JanVoice local reference not found.",
            status_code=404,
            recoverable=True,
        )
    if record["session_id"] != request.session_id:
        raise JanVoiceError(
            error_code="SESSION_OWNERSHIP_MISMATCH",
            message="This reference does not belong to the active session.",
            status_code=403,
            recoverable=True,
        )
    service = get_service(request.service_id)
    candidates = discover_services(category=record["category"], state=record["state"])
    if not service or not any(candidate["id"] == request.service_id for candidate in candidates):
        raise JanVoiceError(
            error_code="SERVICE_NOT_AVAILABLE",
            message="Choose one of the official service candidates shown for this grievance.",
            status_code=400,
            recoverable=True,
        )
    updated = update_official_tracking(
        reference_id=reference_id,
        session_id=request.session_id,
        service_id=request.service_id,
        portal_reference=request.portal_reference,
        status=request.status,
        next_step=request.next_step,
    )
    if not updated:
        raise JanVoiceError(
            error_code="OFFICIAL_TRACKING_NOT_SAVED",
            message="Could not save the portal receipt details to this JanVoice record.",
            status_code=404,
            recoverable=True,
        )
    tracking = _tracking_view(updated)
    assert tracking is not None
    return tracking
