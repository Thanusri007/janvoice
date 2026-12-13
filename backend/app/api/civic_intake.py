from datetime import datetime,timezone
from uuid import uuid4
from fastapi import APIRouter,HTTPException,BackgroundTasks
from pydantic import BaseModel,Field
from app.config import settings
from app.database.db import get_db_connection
from app.security.auth_context import get_current_user_id
from app.agent.classifier import classify
from app.agent.router import reverse_geocode,route
from app.api.mailer import send_notice

router=APIRouter(prefix="/api/v1",tags=["civic intake"])
class ComplaintIn(BaseModel):
 transcript:str=Field(min_length=5,max_length=4000)
 latitude:float|None=Field(default=None,ge=-90,le=90)
 longitude:float|None=Field(default=None,ge=-180,le=180)
 state_hint:str|None=Field(default=None,max_length=80)
 language:str=Field(default="en",pattern="^(en|te|hi|ta|ml|gu|kn|mr)$")
 citizen_name:str=Field(min_length=1,max_length=120)
 citizen_phone:str=Field(min_length=7,max_length=25)
 citizen_email:str|None=Field(default=None,max_length=254)
class ComplaintOut(BaseModel):
 status:str; ticket_id:str; category:str; urgency:str; authority_name:str; channel_url:str; official_filing_status:str; spoken_confirmation:str

@router.post("/file-complaint",response_model=ComplaintOut,status_code=201)
def file_complaint(body:ComplaintIn,background_tasks:BackgroundTasks):
 """Create a JanVoice intake record and return the correct official channel. Does not claim official filing."""
 uid=get_current_user_id()
 if not uid: raise HTTPException(401,"Sign in before saving a civic complaint.")
 try: address=reverse_geocode(body.latitude,body.longitude)
 except Exception: address={}
 triage=classify(body.transcript); target=route(address,body.state_hint,body.language)
 ticket="JV-"+datetime.now(timezone.utc).strftime("%Y")+"-"+uuid4().hex[:8].upper()
 created=datetime.now(timezone.utc).isoformat()
 if settings.database_backend.lower()=="firestore":
  raise HTTPException(503,"Civic intake currently requires the SQLite storage backend.")
 with get_db_connection() as db:
  db.execute("INSERT INTO civic_intake VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)",(ticket,uid,body.transcript,triage.formal_text,triage.category,triage.urgency,body.latitude,body.longitude,target.state,target.district,target.authority,target.channel_url,"received_by_janvoice_not_submitted",created));db.commit()
 if target.email_recipient:
  background_tasks.add_task(send_notice,ticket,triage.formal_text,target.authority,target.email_recipient,body.citizen_email,body.latitude,body.longitude)
 return ComplaintOut(status="received_by_janvoice",ticket_id=ticket,category=triage.category,urgency=triage.urgency,authority_name=target.authority,channel_url=target.channel_url,official_filing_status="not_submitted",spoken_confirmation=f"Your report is saved in JanVoice as {ticket}. It has not been officially filed. Continue to {target.authority} to submit and receive an official reference.")
