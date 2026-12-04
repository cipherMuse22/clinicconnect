import { Branch, DAY_NAMES, api, shortTime } from "../api";
import { Icon } from "../icons";
import { Card, ErrorBox, Loading, useAsync } from "../ui";
import { Link } from "react-router-dom";

export default function ClinicsPage() {
  const list = useAsync(() => api.get<Branch[]>("/branches"), []);
  return (
    <>
      <section className="p-hero"><h1>Our clinics</h1><p>Where to find us and when we are open.</p></section>
      {list.error && <ErrorBox message={list.error} onRetry={() => list.reload()} />}
      {list.loading ? <Loading /> : (
        <div className="p-clinics">
          {(list.data ?? []).filter((b) => b.status === "active").map((b) => (
            <Card key={b.branch_id}>
              <h3><Icon name="branch" size={18} /> {b.branch_name}</h3>
              <p className="muted">{b.address}{b.phone ? ` · ${b.phone}` : ""}</p>
              <ul className="p-hours">
                {[...b.hours].sort((x, y) => x.day_of_week - y.day_of_week).map((h) => (
                  <li key={h.day_of_week}><span>{DAY_NAMES[h.day_of_week]}</span><b>{shortTime(h.open_time)} to {shortTime(h.close_time)}</b></li>
                ))}
              </ul>
              <Link className="btn primary" to="/book">Book here</Link>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
