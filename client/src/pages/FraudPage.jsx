import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@heroui/react";
import { Check, CircleAlert, Link2Off, LockKeyhole, MessageSquareWarning, RefreshCw, ScanEye, ShieldCheck, Terminal } from "lucide-react";
import { PageHeader } from "../components/PageHeader";
import { PaginationBar } from "../components/PaginationBar";
import { useToast } from "../components/ToastProvider";
import { api, userMessage } from "../lib/api";
import { useApi } from "../lib/useApi";

const reasons = {
  private_details: ["Possible request for private details", LockKeyhole],
  intimate_request: ["Possible request for intimate images", MessageSquareWarning],
  listed_link: ["Domain on threat list", Link2Off],
  unsafe_code: ["Active code pattern", Terminal],
  abuse: ["Offensive language", MessageSquareWarning],
  explicit_media: ["Possible nudity", ScanEye],
};
const signals = { text: "Text rule", domain: "Domain match", qr: "QR code", speech: "Speech", ocr: "Text in image", visual: "Image analysis" };
const times = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

function Status({ ready, children }) {
  const Icon = ready ? ShieldCheck : CircleAlert;
  return <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${ready ? "text-success" : "text-warning"}`}>
    <Icon size={15} aria-hidden />{children}
  </span>;
}

export function FraudPage() {
  const [status, setStatus] = useState("open");
  const [page, setPage] = useState(1);
  const [saving, setSaving] = useState(null);
  const { data, error, loading, refresh } = useApi("/fraud", { params: { page, status }, refreshMs: 15000 });
  const { push } = useToast();
  async function review(row) {
    setSaving(row._id);
    try {
      await api.post("/fraud/" + row._id + "/review", { reviewed: !row.reviewedAt });
      if (status !== "all" && data.rows.length === 1 && page > 1) setPage(page - 1);
      else refresh();
    } catch (err) {
      push({ type: "error", title: "Couldn’t update review", description: userMessage(err) });
    } finally { setSaving(null); }
  }
  const tabs = [["open", "Needs review", data?.open], ["reviewed", "Reviewed", data && data.count - data.open], ["all", "All", data?.count]];
  return <div className="space-y-5">
    <PageHeader title="Fraud detection" eyebrow="Chat safety"
      description="Blocked sends and edits from the past 30 days. A flag can be a false positive. Reviewing it keeps the content blocked."
      actions={<Button size="sm" variant="flat" onPress={refresh} isLoading={loading} startContent={<RefreshCw size={15} />}>Refresh</Button>} />
    {data && <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-2xl border border-default-200 bg-content1 px-5 py-4">
      <Status ready={data.links.ready}>{data.links.ready ? "Domain list updated " + times.format(data.links.updatedAt) : "Domain list unavailable"}</Status>
      <Status ready={data.media !== "unavailable"}>Media checks · {data.media}</Status>
      <span className="text-xs text-default-500 sm:ml-auto">Message content and files stay private</span>
    </div>}
    <section className="overflow-hidden rounded-2xl border border-default-200 bg-content1">
      <div className="flex flex-wrap gap-2 border-b border-default-200 p-3">
        {tabs.map(([key, label, number]) => <Button key={key} size="sm" radius="full"
          color={key === status ? "success" : "default"} variant={key === status ? "flat" : "light"}
          aria-pressed={key === status} onPress={() => { setPage(1); setStatus(key); }}>
          {label}<span className="tabular-nums">{number ?? "–"}</span>
        </Button>)}
      </div>
      {error ? <p role="alert" className="p-6 text-sm text-danger">{error}</p>
        : loading || !data ? <div role="status" aria-label="Loading reports" className="animate-pulse space-y-4 p-5">{[1,2,3].map(i => <div key={i} className="h-16 rounded-xl bg-default-100" />)}</div>
        : data.rows.length === 0 ? <div className="grid justify-items-center gap-3 px-4 py-16 text-center text-sm text-default-500">
          <ShieldCheck size={36} className="text-success" />{status === "open" ? "No reports waiting for review." : "No reports in this view."}
        </div> : <ul className="divide-y divide-default-200">{data.rows.map(row => {
          const [label, Icon] = reasons[row.category] ?? ["Safety check", CircleAlert];
          return <li key={row._id} className="grid min-w-0 items-center gap-4 p-5 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_auto]">
            <div className="flex items-start gap-3">
              <span className="rounded-xl bg-warning/10 p-2.5 text-warning"><Icon size={19} /></span>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold">{label}</h2>
                <p className="mt-1 text-xs text-default-500">Blocked {row.source} · {signals[row.signal]}</p>
                <time className="text-xs text-default-500" dateTime={row.createdAt}>{times.format(new Date(row.createdAt))}</time>
              </div>
            </div>
            <div className="min-w-0 text-sm">{row.sender ? <Link to={"/users/" + row.sender._id} className="block truncate font-medium hover:underline">{row.sender.name || "View listener"}</Link> : "Deleted account"}
              <p className="truncate text-xs text-default-500">{row.sender?.email || "No email"}</p>
              <p className="mt-1 text-xs text-default-500">Chat · {row.conversation.slice(-8)}</p>
            </div>
            <div className="flex flex-col items-start gap-1 md:items-end">
              <Button size="sm" variant="flat" isDisabled={!!saving || loading} isLoading={saving === row._id}
                startContent={!row.reviewedAt && <Check size={15} />} onPress={() => review(row)}>{row.reviewedAt ? "Reopen" : "Mark reviewed"}</Button>
              {row.reviewedAt && <span className="text-xs text-default-500">{times.format(new Date(row.reviewedAt))}</span>}
            </div>
          </li>;
        })}</ul>}
      {data && <PaginationBar page={page} {...data} onChange={setPage} />}
    </section>
  </div>;
}
