from __future__ import annotations
from fastapi.testclient import TestClient
from app.main import app
import app.main as main
from app.config import settings
from app.agent.classifier import classify
from app.agent.router import route
import app.api.civic_intake as intake


def test_classifier_categories_and_safety():
 assert classify("A streetlight pole fell down near the road").category=="streetlight"
 assert classify("A live wire is hanging by my house").urgency=="HIGH"
 assert classify("No drinking water supply for three days").category=="water_supply"

def test_language_state_defaults_and_gps_precedence():
 assert route({},None,"te").state=="Telangana"
 assert route({},None,"kn").state=="Karnataka"
 assert route({"state":"Haryana"},"Telangana","te").state=="Haryana"
 assert route({"state":"Telangana","city":"Warangal"},None,"te").authority=="Greater Warangal Municipal Corporation"

def test_authenticated_intake_receipt_lookup_delete(monkeypatch,tmp_path):
 monkeypatch.setattr(settings,"database_path",str(tmp_path/"civic.db"))
 monkeypatch.setattr(settings,"database_backend","sqlite")
 monkeypatch.setattr(settings,"require_firebase_auth",True)
 monkeypatch.setattr(main,"verify_bearer_token",lambda _:{"uid":"test-uid","email":"citizen@example.test"})
 monkeypatch.setattr(intake,"get_current_user_id",lambda:"test-uid")
 monkeypatch.setattr(intake,"get_current_user_email",lambda:"citizen@example.test")
 monkeypatch.setattr(intake,"reverse_geocode",lambda *_:{"state":"Telangana","city":"Warangal","display_name":"Warangal, Telangana"})
 payload={"transcript":"A streetlight pole fell near my house","latitude":17.97,"longitude":79.59,"language":"te","citizen_name":"Example Citizen","citizen_phone":"9999999999","reported_category":"streetlight"}
 with TestClient(app) as client:
  headers={"Authorization":"Bearer test-token"}
  saved=client.post("/api/v1/file-complaint",json=payload,headers=headers)
  assert saved.status_code==201,saved.text
  item=saved.json();assert item["status"]=="received_by_janvoice" and item["official_filing_status"]=="not_submitted"
  assert item["authority_name"]=="Greater Warangal Municipal Corporation"
  key=item["ticket_id"]
  assert client.get("/api/v1/complaints/"+key,headers=headers).status_code==200
  assert client.delete("/api/v1/complaints/"+key,headers=headers).json()=={"deleted":True}
  assert client.get("/api/v1/complaints/"+key,headers=headers).status_code==404
