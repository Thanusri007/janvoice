"use client";

import { useEffect, useMemo, useState } from "react";
import { saveOfficialTracking } from "@/services/api";
import type { ApplicationPacket, OfficialTrackingRecord, PortalCandidate } from "@/types/janvoice";

type Props = {
  packet: ApplicationPacket;
  sessionId: string;
  onTrackingSaved: (tracking: OfficialTrackingRecord) => void;
};

const STATUS_LABELS: Record<OfficialTrackingRecord["status"], string> = {
  SUBMITTED: "Submitted (as reported by you)",
  IN_REVIEW: "Under review (as reported by you)",
  ACTION_REQUIRED: "Portal asks for action (as reported by you)",
  RESOLVED: "Resolved (as reported by you)",
};

export default function ApplicationHandoff({ packet, sessionId, onTrackingSaved }: Props) {
  const [serviceId, setServiceId] = useState(packet.official_tracking?.official_service_id || "");
  const [portalReference, setPortalReference] = useState(packet.official_tracking?.portal_reference || "");
  const [status, setStatus] = useState<OfficialTrackingRecord["status"]>(packet.official_tracking?.status || "SUBMITTED");
  const [nextStep, setNextStep] = useState(packet.official_tracking?.next_step || "");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const selectedService = useMemo(() => packet.services.find((s) => s.id === serviceId), [packet.services, serviceId]);

  useEffect(() => {
    if (!serviceId && packet.services.length === 1) setServiceId(packet.services[0].id);
  }, [packet.services, serviceId]);

  async function copyValue(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setNotice("Copied. Paste it into the matching field on the official portal, then review it there.");
      setError("");
    } catch {
      setError("Clipboard access was blocked. Select and copy the text manually.");
    }
  }

  function downloadPacket() {
    const blob = new Blob([JSON.stringify(packet, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `janvoice-${packet.janvoice_reference}-filing-notes.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function saveReceipt() {
    if (!selectedService || !portalReference.trim()) {
      setError("Choose the portal you used and enter the reference printed on its receipt.");
      return;
    }
    setBusy(true); setError(""); setNotice("");
    try {
      const tracking = await saveOfficialTracking(packet.janvoice_reference, {
        session_id: sessionId,
        service_id: selectedService.id,
        portal_reference: portalReference.trim(),
        status,
        next_step: nextStep.trim() || undefined,
      });
      onTrackingSaved(tracking);
      setNotice("Saved as citizen-reported portal information. JanVoice has not independently checked this reference or status.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save those portal details.");
    } finally { setBusy(false); }
  }

  return <section className="handoff" aria-label="Prepare government portal handoff">
    <small>05 / CITIZEN-CONTROLLED PORTAL HANDOFF</small>
    <h2>Prepare your filing details.</h2>
    <p className="handoffNotice">{packet.submission_notice}</p>

    <label className="handoffSelect">Choose the service that matches your scheme or issue
      <select value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
        <option value="">Choose a government service</option>
        {packet.services.map((service) => <option value={service.id} key={service.id}>{service.name}</option>)}
      </select>
    </label>

    {selectedService && <article className="portalChoice">
      <h3>{selectedService.name}</h3>
      <p>{selectedService.notes}</p>
      <p className="sourceLine">Directory source: <a href={selectedService.source_url} target="_blank" rel="noopener noreferrer">{selectedService.source_name} ↗</a> · checked {selectedService.verified_on}</p>
      <div className="actions">
        <a className="portalAction" href={selectedService.application_url || selectedService.url} target="_blank" rel="noopener noreferrer">Open official service ↗</a>
        {selectedService.application_url && <a href={selectedService.url} target="_blank" rel="noopener noreferrer">Open scheme information ↗</a>}
      </div>
      <p className="handoffCaution">JanVoice does not send these details to the portal. Do not share OTPs or CAPTCHA answers here. Check the portal address and every field before submitting.</p>
    </article>}

    <h3>Details to use on the portal</h3>
    <div className="packetFields">
      {packet.packet_fields.map((field) => <article key={field.key}>
        <div><b>{field.label}{field.optional_sensitive ? " · optional sensitive detail" : ""}</b><small>{field.mapping_status}</small></div>
        <p>{field.value || (field.optional_sensitive ? "Not provided" : "Missing — return to the review and add this detail")}</p>
        {field.value && <button onClick={() => copyValue(field.value)}>Copy detail</button>}
      </article>)}
    </div>
    <button onClick={downloadPacket}>Download filing notes (JSON)</button>
    <p className="fine">The download includes any pension/member ID you chose to store. Keep it private and delete your JanVoice session when finished.</p>

    <div className="portalTracking">
      <small>AFTER YOU SUBMIT ON THE OFFICIAL PORTAL</small>
      <h3>Save the portal receipt for later.</h3>
      <p>Only do this after the portal itself confirms submission. Copy the portal-issued reference from its confirmation page. JanVoice cannot query this portal or verify the status.</p>
      {packet.official_tracking && <p className="reportedStatus"><b>Citizen-reported:</b> {packet.official_tracking.official_portal_name} · {packet.official_tracking.portal_reference} · {STATUS_LABELS[packet.official_tracking.status]}</p>}
      <div className="ledger">
        <label>Portal used<select value={serviceId} onChange={(e) => setServiceId(e.target.value)}><option value="">Choose a service</option>{packet.services.map((s: PortalCandidate) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
        <label>Official portal reference<input value={portalReference} maxLength={120} onChange={(e) => setPortalReference(e.target.value)} placeholder="From the portal confirmation" /></label>
        <label>Portal status<select value={status} onChange={(e) => setStatus(e.target.value as OfficialTrackingRecord["status"])}>{Object.entries(STATUS_LABELS).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
        <label>Next step shown by the portal (optional)<textarea value={nextStep} maxLength={1000} onChange={(e) => setNextStep(e.target.value)} placeholder="Enter only what the portal tells you" /></label>
      </div>
      <button className="action" disabled={busy || !sessionId} onClick={saveReceipt}>{busy ? "Saving…" : "Save citizen-reported portal receipt"}</button>
      <p className="fine">No processing time or official status is inferred. Return to the portal and check there when you need an authoritative update.</p>
    </div>
    {notice && <p role="status" className="handoffNotice">{notice}</p>}
    {error && <p role="alert" className="notice">{error}</p>}
  </section>;
}
