"""SMTP notifier for explicitly configured, source-verified complaint mailboxes.

SMTP acceptance is not an official grievance registration receipt.
"""
import asyncio, os, smtplib
from email.message import EmailMessage
from typing import Sequence

def _deliver(host:str,port:int,user:str,password:str,sender:str,recipients:Sequence[str],cc:str|None,msg:EmailMessage)->None:
 with smtplib.SMTP(host,port,timeout=8) as server:
  server.starttls();server.login(user,password)
  server.send_message(msg,from_addr=sender,to_addrs=[*recipients,*([cc] if cc else [])])
async def send_notice(ticket_id:str,formal_text:str,authority:str,recipient:str,citizen_email:str|None,lat:float|None,lon:float|None)->bool:
 """Send only when recipient exactly matches configured allow-list; return SMTP acceptance."""
 host=os.getenv("SMTP_HOST");user=os.getenv("SMTP_USER");password=os.getenv("SMTP_PASS");sender=os.getenv("SMTP_FROM",user or "")
 allowed={x.strip().casefold() for x in os.getenv("CIVIC_EMAIL_ALLOWLIST","").split(",") if x.strip()}
 if not (host and user and password and sender and recipient.casefold() in allowed):return False
 msg=EmailMessage();msg["Subject"]=f"JanVoice civic representation {ticket_id} — {authority}";msg["From"]=sender;msg["To"]=recipient
 if citizen_email:msg["Cc"]=citizen_email;msg["Reply-To"]=citizen_email
 maps=f"\nLocation: https://maps.google.com/?q={lat},{lon}" if lat is not None and lon is not None else ""
 msg.set_content(f"JanVoice civic representation\nTicket: {ticket_id}\nAuthority/channel: {authority}\n\n{formal_text}{maps}\n\nThis email is a citizen representation. Please confirm receipt and provide the official reference number.")
 await asyncio.to_thread(_deliver,host,int(os.getenv("SMTP_PORT","587")),user,password,sender,[recipient],citizen_email,msg)
 return True
