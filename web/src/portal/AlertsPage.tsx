import { Alert, api } from "../api";
import { Icon } from "../icons";
import { Card, Empty, ErrorBox, Loading, useAsync } from "../ui";

export default function AlertsPage() {
  const list = useAsync(() => api.get<Alert[]>("/me/notifications"), [], 30000);
  const rows = list.data ?? [];
  const unread = rows.filter((r) => !r.read).length;
  const when = (iso: string) => new Date(iso).toLocaleString("en-ZA", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  return (
    <>
      <section className="p-hero"><h1>Alerts</h1><p>Booking confirmations, reminders and queue updates.</p></section>
      {list.error && <ErrorBox message={list.error} onRetry={() => list.reload()} />}
      <Card title={unread ? `${unread} new` : "All caught up"} actions={unread > 0 && <button onClick={async () => { await api.post("/me/notifications/read-all"); list.reload(true); }}>Mark all as read</button>}>
        {list.loading ? <Loading /> : rows.length === 0 ? <Empty icon="bell" title="No alerts yet">We will tell you here when something changes.</Empty> : (
          <ul className="p-alerts">
            {rows.map((a) => (
              <li key={a.notification_id} className={a.read ? "" : "new"}>
                <Icon name="bell" size={16} />
                <div><p>{a.message}</p><small className="muted">{when(a.sent_at)}</small></div>
                {!a.read && <button className="link" onClick={async () => { await api.post(`/me/notifications/${a.notification_id}/read`); list.reload(true); }}>Mark read</button>}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
