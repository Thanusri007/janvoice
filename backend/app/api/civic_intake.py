from datetime import datetime,timezone
import asyncio
from uuid import uuid4
from fastapi import APIRouter,HTTPException,BackgroundTasks
from pydantic import BaseModel,Field
from app.config import settings
from app.database.db import get_db_connection
from app.security.auth_context import get_current_user_email,get_current_user_id
from app.agent.classifier import classify
from app.agent.router import reverse_geocode,route
from app.api.mailer import send_notice,mail_is_configured
from app.api.portal_bot import inspect_public_portal

router=APIRouter(prefix="/api/v1",tags=["civic intake"])
class ComplaintIn(BaseModel):
 transcript:str=Field(min_length=5,max_length=4000)
 latitude:float|None=Field(default=None,ge=-90,le=90)
 longitude:float|None=Field(default=None,ge=-180,le=180)
 state_hint:str|None=Field(default=None,max_length=80)
 language:str=Field(default="en",pattern="^(en|te|hi|ta|ml|gu|kn|mr)$")
 citizen_name:str=Field(min_length=1,max_length=120)
 citizen_phone:str=Field(min_length=7,max_length=25)
 reported_category:str|None=Field(default=None,pattern="^(streetlight|roads|flooding_drainage|electricity|sanitation|water_supply|general_civic)$")
class ComplaintOut(BaseModel):
 status:str; ticket_id:str; category:str; urgency:str; authority_name:str; channel_url:str; official_filing_status:str; notification_status:str; spoken_confirmation:str

@router.post("/file-complaint",response_model=ComplaintOut,status_code=201)
def file_complaint(body:ComplaintIn,background_tasks:BackgroundTasks):
 """Create a JanVoice intake record and return its official next-step channel."""
 uid=get_current_user_id(); email=get_current_user_email()
 if not uid or not email: raise HTTPException(401,"Sign in with a verified Google account before saving a civic complaint.")
 try: address=reverse_geocode(body.latitude,body.longitude)
 except Exception: address={}
 triage=classify(body.transcript)
 category=body.reported_category or triage.category
 target=route(address,body.state_hint,body.language)
 ticket="JV-"+datetime.now(timezone.utc).strftime("%Y")+"-"+uuid4().hex[:8].upper()
 created=datetime.now(timezone.utc).isoformat()
 record={"ticket_id":ticket,"owner_uid":uid,"citizen_email":email,"transcript":body.transcript,"formal_text":triage.formal_text,"category":category,"urgency":triage.urgency,"latitude":body.latitude,"longitude":body.longitude,"state":target.state,"district":target.district,"authority":target.authority,"official_channel":target.channel_url,"status":"received_by_janvoice_not_submitted","created_at":created}
 if settings.database_backend.lower()=="firestore":
  from app.database.firestore_db import _client
  _client().collection("civic_intake").document(ticket).set(record)
 else:
  with get_db_connection() as db:
   db.execute("INSERT INTO civic_intake VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)",(ticket,uid,body.transcript,triage.formal_text,category,triage.urgency,body.latitude,body.longitude,target.state,target.district,target.authority,target.channel_url,"received_by_janvoice_not_submitted",created));db.commit()
 mail_status="queued" if mail_is_configured(target.email_recipient) else "not_configured"
 if mail_status=="queued":
  background_tasks.add_task(send_notice,ticket,triage.formal_text,target.authority,target.email_recipient,email,body.citizen_name,body.citizen_phone,body.latitude,body.longitude)
 return ComplaintOut(status="received_by_janvoice",ticket_id=ticket,category=category,urgency=triage.urgency,authority_name=target.authority,channel_url=target.channel_url,official_filing_status="not_submitted",notification_status=mail_status,spoken_confirmation=f"Your report is saved in JanVoice as {ticket}. It has not been officially filed. Continue to {target.authority} to submit and receive an official reference.")


@router.get("/complaints/{ticket_id}")
def get_civic_complaint(ticket_id:str):
 uid=get_current_user_id()
 if not uid: raise HTTPException(401,"Sign in to view this JanVoice record.")
 if settings.database_backend.lower()=="firestore":
  from app.database.firestore_db import _client
  snap=_client().collection("civic_intake").document(ticket_id).get()
  data=snap.to_dict() if snap.exists else None
  if not data or data.get("owner_uid")!=uid: raise HTTPException(404,"JanVoice record not found.")
  return {k:data[k] for k in ("ticket_id","category","urgency","authority","official_channel","status","created_at")}
 with get_db_connection() as db:
  row=db.execute("SELECT ticket_id,category,urgency,authority,official_channel,status,created_at FROM civic_intake WHERE ticket_id=? AND owner_uid=?",(ticket_id,uid)).fetchone()
 if not row: raise HTTPException(404,"JanVoice record not found.")
 return dict(row)

@router.delete("/complaints/{ticket_id}")
def delete_civic_complaint(ticket_id:str):
 uid=get_current_user_id()
 if not uid: raise HTTPException(401,"Sign in to delete this JanVoice record.")
 if settings.database_backend.lower()=="firestore":
  from app.database.firestore_db import _client
  ref=_client().collection("civic_intake").document(ticket_id);snap=ref.get();data=snap.to_dict() if snap.exists else None
  if not data or data.get("owner_uid")!=uid: raise HTTPException(404,"JanVoice record not found.")
  ref.delete();return {"deleted":True}
 with get_db_connection() as db:
  cur=db.execute("DELETE FROM civic_intake WHERE ticket_id=? AND owner_uid=?",(ticket_id,uid));db.commit()
 if not cur.rowcount: raise HTTPException(404,"JanVoice record not found.")
 return {"deleted":True}


def _run_portal_inspection(job_id:str,url:str):
 try:
  result=asyncio.run(inspect_public_portal(url));status="ready";title=result.get("title");error=None
 except Exception as exc:
  status="failed";title=None;error=str(exc)[:300]
 now=datetime.now(timezone.utc).isoformat()
 with get_db_connection() as db:
  db.execute("UPDATE civic_portal_jobs SET status=?,title=?,error=?,updated_at=? WHERE job_id=?",(status,title,error,now,job_id));db.commit()

@router.post("/complaints/{ticket_id}/inspect-portal",status_code=202)
def inspect_complaint_portal(ticket_id:str,background_tasks:BackgroundTasks):
 uid=get_current_user_id()
 if not uid: raise HTTPException(401,"Sign in to continue.")
 if settings.database_backend.lower()=="firestore": raise HTTPException(503,"Background portal preview currently requires SQLite storage.")
 with get_db_connection() as db:
  record=db.execute("SELECT official_channel FROM civic_intake WHERE ticket_id=? AND owner_uid=?",(ticket_id,uid)).fetchone()
 if not record: raise HTTPException(404,"JanVoice record not found.")
 job=uuid4().hex;now=datetime.now(timezone.utc).isoformat();url=record["official_channel"]
 with get_db_connection() as db:
  db.execute("INSERT INTO civic_portal_jobs VALUES(?,?,?,?,?,?,?,?,?)",(job,ticket_id,uid,url,"queued",None,None,now,now));db.commit()
 background_tasks.add_task(_run_portal_inspection,job,url)
 return {"job_id":job,"status":"queued","visible_browser":False,"submitted":False}

@router.get("/portal-inspections/{job_id}")
def get_portal_inspection(job_id:str):
 uid=get_current_user_id()
 if not uid: raise HTTPException(401,"Sign in to continue.")
 if settings.database_backend.lower()=="firestore": raise HTTPException(503,"Background portal preview currently requires SQLite storage.")
 with get_db_connection() as db:
  row=db.execute("SELECT job_id,ticket_id,url,status,title,error,created_at,updated_at FROM civic_portal_jobs WHERE job_id=? AND owner_uid=?",(job_id,uid)).fetchone()
 if not row: raise HTTPException(404,"Portal inspection not found.")
 return dict(row)
