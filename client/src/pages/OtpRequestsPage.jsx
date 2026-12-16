import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button, Chip, Input, Select, SelectItem } from "@heroui/react";
import { CheckCircle2, CircleAlert, Clock3, KeyRound, LockKeyhole, MailCheck, Plug, RefreshCw, Search } from "lucide-react";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import { TableSkeleton } from "../components/Loading";
import { PageHeader } from "../components/PageHeader";
import { PaginationBar } from "../components/PaginationBar";
import { UserCell } from "../components/UserCell";
import { formatDateTime, formatNumber, shortId, timeAgo } from "../lib/format";
import { useApi, useDebounced } from "../lib/useApi";
import { deliveryMessage, mailChannel, useMailCheck } from "../lib/useMailCheck";

const outcomes = {
  pending: { label: "Pending", color: "warning" },
  verified: { label: "Verified", color: "primary" },
  success: { label: "Successful", color: "success" },
  failed: { label: "Failed", color: "danger" },
  expired: { label: "Expired", color: "default" },
  superseded: { label: "Replaced", color: "default" },
};
const reasons = {
  delivery: "Email not confirmed",
  attempts: "Too many incorrect codes",
  account: "Account details changed",
  save: "Password not saved",
};
const stats = [
  ["total", "Requests", KeyRound, "text-primary"],
  ["sent", "Emails sent", MailCheck, "text-sky-500"],
  ["success", "Passwords reset", CheckCircle2, "text-success"],
  ["failed", "Failed", CircleAlert, "text-danger"],
];
const columns = "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 px-4 xl:grid-cols-[minmax(0,1.15fr)_6rem_minmax(0,1.05fr)_9rem_8rem] xl:px-5";

function ResetRow({ item }) {
  const { user, status, delivery, reference } = item;
  const outcome = outcomes[status];
  const deliveryLabel = delivery === "sent" ? "Sent" : delivery === "failed" ? "Failed"
    : status === "pending" ? "Sending" : "Unconfirmed";
  const channel = mailChannel(item.deliveryChannel);
  const note = item.deliveryIssue ? "Email failed" : reasons[item.failure] ?? (status === "verified" ? "Waiting for password"
    : status === "pending" ? (item.attempts ? item.attempts + " incorrect " + (item.attempts === 1 ? "try" : "tries")
      : "Waiting for code") : formatDateTime(status === "expired" ? item.expiresAt : item.finishedAt));

  return (
    <li className={columns + " py-4 hover:bg-default-100/30"}>
      <Link to={"/users/" + user.id} title={user.email} className="min-w-0 rounded-lg hover:underline">
        <UserCell user={user} secondary={user.name ? user.email : shortId(user.id)} />
      </Link>
      <div className="text-right xl:text-left">
        <span className="sr-only">Hidden OTP</span>
        <span aria-hidden className="text-sm font-bold tracking-[.12em] text-default-500">••••••</span>
        <p className="mt-0.5 font-mono text-[11px] text-default-500">#{reference}</p>
      </div>
      <div className="min-w-0 text-xs">
        <div className="flex items-center gap-1.5 font-medium">
          {delivery === "sent" ? <MailCheck size={15} aria-hidden className="shrink-0 text-success" />
            : delivery === "failed" ? <CircleAlert size={15} aria-hidden className="text-danger" />
              : <Clock3 size={15} aria-hidden className="text-default-500" />}
          {deliveryLabel}
          {item.sentAt && <time dateTime={item.sentAt} title={formatDateTime(item.sentAt)} className="truncate font-normal text-default-500">{timeAgo(item.sentAt)}</time>}
        </div>
        <p className="mt-1 truncate text-[11px] text-default-500" title={item.sender || channel}>
          {item.sender ? "From " + item.sender : channel || "Zyrava"}
          {channel && item.sender && <span className="block">{channel}</span>}
        </p>
      </div>
      <div className="text-right xl:text-left">
        <Chip variant="flat" color={outcome.color} size="sm">{outcome.label}</Chip>
        <p className="mt-1 max-w-36 text-[11px] text-default-500">{note}</p>
      </div>
      <time dateTime={item.createdAt} className="col-span-2 flex justify-between text-xs text-default-500 xl:col-span-1 xl:block xl:text-right">
        <span className="xl:hidden">Requested</span>
        <span className="hidden font-medium text-foreground xl:block">{timeAgo(item.createdAt)}</span>
        <span className="text-[11px] xl:mt-1 xl:block">{formatDateTime(item.createdAt)}</span>
      </time>
      {delivery === "failed" && item.deliveryIssue && (
        <p className="col-span-full flex items-start gap-2 rounded-lg bg-warning/10 px-3 py-2 text-xs leading-5 text-foreground/85 [overflow-wrap:anywhere]">
          <CircleAlert size={15} aria-hidden className="mt-0.5 shrink-0 text-warning" />
          {deliveryMessage(item.deliveryIssue)}
        </p>
      )}
    </li>
  );
}

export function OtpRequestsPage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const q = useDebounced(search.trim().replace(/^#/, ""));
  const { data, loading, error, refresh } = useApi("/otp-requests", { params: { page, limit: 20, status, q } });
  const { checking, checkConnection, result } = useMailCheck("/otp-requests/check");

  useEffect(() => {
    if (data?.page === page && page > data.pages) setPage(data.pages);
  }, [data, page]);

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Password recovery" title="OTP Requests"
        description="Password reset emails and outcomes from the last 30 days."
        actions={<>
          <Button size="sm" variant="bordered" className="border border-foreground/15" onPress={checkConnection}
            isLoading={checking} startContent={!checking && <Plug size={15} aria-hidden />}>
            {checking ? "Checking…" : "Test connection"}
          </Button>
          <Button size="sm" variant="flat" onPress={refresh} isLoading={loading}
            startContent={!loading && <RefreshCw size={15} aria-hidden />}>Refresh</Button>
        </>} />
      {result && (
        <div role="status" className={"flex items-start gap-2 rounded-xl px-4 py-3 text-sm [overflow-wrap:anywhere] " +
          (result.ok ? "bg-success/10 text-success" : "bg-warning/10 text-warning")}>
          {result.ok ? <CheckCircle2 size={17} className="mt-0.5 shrink-0" aria-hidden />
            : <CircleAlert size={17} className="mt-0.5 shrink-0" aria-hidden />}
          {result.text}
        </div>
      )}
      {data && <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map(([key, label, Icon, color]) => (
          <div key={key} className="surface p-4">
            <dt className="flex items-center gap-2 text-xs font-medium text-default-500">
              <Icon size={16} aria-hidden className={color + " shrink-0"} />{label}
            </dt>
            <dd className="mt-2 font-display text-2xl font-semibold tabular-nums">{formatNumber(data[key])}</dd>
          </div>
        ))}
      </dl>}
      <section className="surface overflow-hidden" aria-label="Password reset requests">
        <div className="flex flex-col gap-3 border-b border-default-200/60 p-4 sm:flex-row sm:items-center">
          <Input size="sm" variant="bordered" isClearable aria-label="Search requests" placeholder="Name, email or reference"
            maxLength={254} value={search} onValueChange={value => { setSearch(value); setPage(1); }}
            startContent={<Search size={16} className="shrink-0 text-default-500" />}
            classNames={{ inputWrapper: "border-default-200 bg-content2/40" }} className="min-w-0 sm:mr-auto sm:max-w-md" />
          <Select size="sm" className="sm:w-44" aria-label="Filter by reset status" selectedKeys={[status]} disallowEmptySelection
            onSelectionChange={keys => { setStatus(Array.from(keys)[0] ?? "all"); setPage(1); }}>
            <SelectItem key="all">All statuses</SelectItem>
            {Object.entries(outcomes).map(([key, item]) => <SelectItem key={key}>{item.label}</SelectItem>)}
          </Select>
        </div>
        {error ? <ErrorState message={error} onRetry={refresh} /> : !data ? <TableSkeleton /> : !data.items.length ? (
          <EmptyState title="No requests found" className="m-4"
            description={q || status !== "all" ? "Try another name, email, reference or status." : "Reset emails requested from the login page will appear here."} />
        ) : (
          <>
            <div aria-hidden className={columns + " hidden bg-default-100/40 py-3 text-xs font-medium text-default-500 xl:grid"}>
              <span>Recipient</span><span>OTP / Ref</span><span>Email delivery</span><span>Password reset</span><span className="text-right">Requested</span>
            </div>
            <ul className="divide-y divide-default-200/60">
              {data.items.map(item => <ResetRow key={item.reference + item.createdAt} item={item} />)}
            </ul>
            <PaginationBar page={data.page} pages={data.pages} total={data.total} limit={data.limit} onChange={setPage} />
          </>
        )}
      </section>
      <p className="flex items-start gap-2 text-xs leading-relaxed text-default-500">
        <LockKeyhole size={14} aria-hidden className="mt-0.5 shrink-0" />
        Only the recipient sees the code. Match a request using the reference at the bottom of the email.
      </p>
    </div>
  );
}
