import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";

import { api, Board, ticket } from "../api";
import { Icon, LogoMark } from "../icons";
import { useAsync } from "../ui";

/** Full-screen queue board for a TV in the waiting room. Public: queue numbers only, never names. */
export default function DisplayBoard() {
  const { branchId } = useParams();
  const board = useAsync(() => api.get<Board>(`/branches/${branchId}/queue/board`), [branchId], 4000);
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const b = board.data;
  const [first, ...others] = b?.serving ?? [];

  return (
    <div className="board">
      <header>
        <Link className="brand" to="/queue" title="Back to the queue dashboard" aria-label="ClinicConnect, back to the queue dashboard"><LogoMark size={44} /> <span>Clinic<b>Connect</b></span></Link>
        <div className="board-branch"><Icon name="branch" size={24} /> {b?.branch_name ?? ""}</div>
        <div className="board-clock"><small>Time now</small><span>{now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span></div>
      </header>

      {board.error && !b ? (
        <div className="board-msg">This screen cannot reach the clinic system. Please ask at the desk.</div>
      ) : (
        <div className="board-grid">
          <section className="board-serving">
            <h2>Now serving</h2>
            {first ? (
              <>
                <div key={first.queue_number} className={`board-big ${first.status}`}>
                  <span className="board-number">{ticket(first.queue_number)}</span>
                  <span className="board-sub">{first.status === "called" ? "Please go through" : "In consultation"}</span>
                </div>
                {others.length > 0 && (
                  <div className="board-also">
                    {others.map((t) => (
                      <div key={t.queue_number}><span>{ticket(t.queue_number)}</span><small>{t.status === "called" ? "Go through" : "In consultation"}</small></div>
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="board-big idle"><span className="board-empty-big">Queue empty</span><span className="board-sub">The next patient will appear here</span></div>
            )}
          </section>
          <section className="board-next">
            <h2><span>Next in line</span>{b && <span className="board-pill">{b.waiting_count} waiting</span>}</h2>
            {b && b.waiting.length > 0 ? (
              <ol>
                {b.waiting.slice(0, 8).map((n, i) => (
                  <li key={n} className={i === 0 ? "first" : ""}><span>{ticket(n)}</span>{i === 0 && <em>Next</em>}</li>
                ))}
              </ol>
            ) : (
              <div className="board-empty"><strong>Nobody is waiting</strong><span>Please check in at the desk or in the app</span></div>
            )}
          </section>
        </div>
      )}
      <footer><span>Check in with the ClinicConnect app or at the desk. Please keep your number handy and listen for it to be called.</span></footer>
    </div>
  );
}
