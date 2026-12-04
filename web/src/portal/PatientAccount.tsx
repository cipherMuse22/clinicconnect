import { useState } from "react";
import { useNavigate } from "react-router-dom";

import { Membership, api } from "../api";
import { useAuth } from "../auth";
import { Card, Loading, useAsync } from "../ui";

export default function PatientAccount() {
  const { patient, logout } = useAuth();
  const navigate = useNavigate();
  const member = useAsync(() => api.get<Membership>("/me/membership"), []);
  const qr = useAsync(() => api.blobUrl("/me/membership/qr.png"), []);
  const [show, setShow] = useState(false);
  return (
    <>
      <section className="p-hero"><h1>My account</h1><p>Your details and membership card.</p></section>
      <Card title="Details">
        <dl className="p-details">
          <div><dt>Name</dt><dd>{patient?.first_name} {patient?.last_name}</dd></div>
          <div><dt>Email</dt><dd>{patient?.email}</dd></div>
          <div><dt>Cell number</dt><dd>{patient?.phone}</dd></div>
        </dl>
      </Card>
      <Card title="Membership card">
        {member.loading ? <Loading rows={2} /> : (
          <div className="p-member">
            <div>
              <p className="muted">Show this at reception so staff can find you quickly.</p>
              <p className="p-memno">{member.data?.membership_number}</p>
              <p className="muted small">Member since {member.data?.issued_date}</p>
              <button onClick={() => setShow(!show)}>{show ? "Hide QR code" : "Show QR code"}</button>
            </div>
            {show && qr.data && <img src={qr.data} alt="Your membership QR code" width={170} height={170} />}
          </div>
        )}
      </Card>
      <Card>
        <button className="danger" onClick={() => { logout(); navigate("/login"); }}>Sign out</button>
      </Card>
    </>
  );
}
