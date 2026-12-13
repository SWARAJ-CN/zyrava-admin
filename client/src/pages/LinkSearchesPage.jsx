import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button, Chip, Input, Select, SelectItem } from "@heroui/react";
import { AudioLines, Copy, ExternalLink, Instagram, RefreshCw, Search, UserRound, Youtube } from "lucide-react";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import { TableSkeleton } from "../components/Loading";
import { PageHeader } from "../components/PageHeader";
import { PaginationBar } from "../components/PaginationBar";
import { RangePicker } from "../components/RangePicker";
import { useToast } from "../components/ToastProvider";
import { UserCell } from "../components/UserCell";
import { formatDateTime, formatNumber, shortId, timeAgo } from "../lib/format";
import { useApi, useDebounced } from "../lib/useApi";

const platforms = {
  youtube: { label: "YouTube", Icon: Youtube, color: "text-rose-500" },
  instagram: { label: "Instagram", Icon: Instagram, color: "text-fuchsia-500" },
  spotify: { label: "Spotify", Icon: AudioLines, color: "text-emerald-500" },
};
const outcomes = {
  identified: "Identified",
  no_match: "No match",
  unavailable: "Lookup unavailable",
};
const columns = "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 px-4 md:grid-cols-[minmax(0,1fr)_7rem_minmax(0,1.8fr)_8rem] lg:px-5";

function SearchRow({ item }) {
  const { push } = useToast();
  const { label, Icon, color } = platforms[item.source];
  const { user } = item;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(item.url);
      push({ type: "success", title: "Link copied" });
    } catch {
      push({ type: "error", title: "Couldn’t copy the link", description: "Select the link text to copy it manually." });
    }
  }

  return (
    <li className={columns + " py-4 hover:bg-default-100/30"}>
      {user ? (
        <Link to={"/users/" + user.id} className="col-span-2 min-w-0 rounded-lg hover:underline md:col-span-1" title={user.email ?? user.phone ?? "View listener profile"}>
          <UserCell user={user} secondary={user.name ? undefined : shortId(user.id)} />
        </Link>
      ) : (
        <div className="col-span-2 flex min-w-0 items-center gap-3 text-sm text-default-500 md:col-span-1">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-default-100">
            <UserRound size={16} aria-hidden />
          </span>
          {item.guest ? "Guest" : "Deleted account"}
        </div>
      )}
      <div className="flex items-center gap-2 text-xs font-medium">
        <Icon aria-hidden size={17} className={color} />{label}
      </div>
      <div className="col-span-2 flex min-w-0 items-center gap-2 md:col-span-1">
        <div className="min-w-0 flex-1">
          {item.query ? (
            <p className="break-words text-[13px] font-medium text-foreground">{item.query}</p>
          ) : (
            <Chip size="sm" variant="flat" color={item.outcome === "no_match" ? "default" : "warning"}>
              {outcomes[item.outcome]}
            </Chip>
          )}
          <a href={item.url} target="_blank" rel="noopener noreferrer" className="mt-1 block break-all text-xs leading-5 text-primary hover:underline">
            {item.url}<ExternalLink aria-hidden size={12} className="ml-1 inline" />
          </a>
        </div>
        <Button isIconOnly size="sm" variant="light" aria-label={"Copy " + label + " link"} onPress={copyLink}>
          <Copy size={15} className="text-default-500" />
        </Button>
      </div>
      <time dateTime={item.createdAt} className="col-start-2 row-start-2 text-right text-xs md:col-start-4 md:row-start-1">
        <span className="hidden font-medium md:block">{timeAgo(item.createdAt)}</span>
        <span className="block text-[11px] text-default-500 md:mt-1">{formatDateTime(item.createdAt)}</span>
      </time>
    </li>
  );
}

export function LinkSearchesPage() {
  const [page, setPage] = useState(1);
  const [range, setRange] = useState("30d");
  const [source, setSource] = useState("all");
  const [outcome, setOutcome] = useState("all");
  const [search, setSearch] = useState("");
  const q = useDebounced(search.trim());
  const { data, loading, error, refresh } = useApi("/link-searches", {
    params: { page, limit: 20, range, q, source, outcome },
  });

  useEffect(() => {
    if (data?.page === page && page > data.pages) setPage(data.pages);
  }, [data, page]);

  function change(setValue, value) {
    setValue(value);
    setPage(1);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Find a song by link"
        title="Quick Link Search History"
        actions={<>
          <RangePicker value={range} onChange={value => change(setRange, value)} />
          <Button size="sm" isIconOnly variant="flat" onPress={refresh} isLoading={loading} aria-label="Refresh link searches">
            <RefreshCw size={16} />
          </Button>
        </>}
      />
      {data && <div className="flex flex-wrap gap-2 text-xs">
        <Chip size="sm" variant="flat" className="bg-primary/15 text-foreground">{formatNumber(data.total)} {data.total === 1 ? "search" : "searches"}</Chip>
        <Chip size="sm" variant="flat" color="success">{formatNumber(data.identified)} identified</Chip>
        <Chip size="sm" variant="flat">{formatNumber(data.guests)} by guests</Chip>
      </div>}
      <section className="surface overflow-hidden" aria-label="Link searches">
        <div className="flex flex-col gap-3 border-b border-default-200/60 p-4 md:flex-row md:items-center">
          <Input size="sm" variant="bordered" isClearable aria-label="Search by listener, link or song"
            placeholder="Listener, link or song" maxLength={200} value={search}
            onValueChange={value => change(setSearch, value)} startContent={<Search size={16} className="shrink-0 text-default-500" />}
            classNames={{ inputWrapper: "border-default-200 bg-content2/40" }} className="min-w-0 md:mr-auto md:max-w-md" />
          <div className="grid gap-2 min-[365px]:grid-cols-2 md:w-[21rem] md:shrink-0">
            <Select size="sm" aria-label="Filter by platform" selectedKeys={[source]} disallowEmptySelection
              onSelectionChange={keys => change(setSource, Array.from(keys)[0] ?? "all")}>
              <SelectItem key="all">All platforms</SelectItem>
              {Object.entries(platforms).map(([key, item]) => <SelectItem key={key}>{item.label}</SelectItem>)}
            </Select>
            <Select size="sm" aria-label="Filter by result" selectedKeys={[outcome]} disallowEmptySelection
              onSelectionChange={keys => change(setOutcome, Array.from(keys)[0] ?? "all")}>
              <SelectItem key="all">All results</SelectItem>
              {Object.entries(outcomes).map(([key, label]) => <SelectItem key={key}>{label}</SelectItem>)}
            </Select>
          </div>
        </div>
        {error ? <ErrorState message={error} onRetry={refresh} /> : !data ? <TableSkeleton /> : !data.items.length ? (
          <EmptyState title="No link searches" className="m-4"
            description={q || source !== "all" || outcome !== "all" ? "Try a different listener, link or filter." : "Searches from Find a song by link will appear here."} />
        ) : (
          <>
            <div aria-hidden className={columns + " hidden bg-default-100/40 py-3 text-xs font-medium text-default-500 md:grid"}>
              <span>Listener</span><span>Platform</span><span>Result and link</span><span className="text-right">Searched</span>
            </div>
            <ul className="divide-y divide-default-200/60">
              {data.items.map(item => <SearchRow key={item.id} item={item} />)}
            </ul>
            <PaginationBar page={data.page} pages={data.pages} total={data.total} limit={data.limit} onChange={setPage} />
          </>
        )}
      </section>
    </div>
  );
}
