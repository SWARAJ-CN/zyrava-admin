import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Button, Dropdown, DropdownItem, DropdownMenu, DropdownTrigger, Input,
} from "@heroui/react";
import {
  Activity, ArrowDownWideNarrow, ChevronDown, Clock3, Ellipsis, Heart, ListMusic,
  Mail, RefreshCw, Search, Smartphone, Trash2, UserRound, UsersRound,
} from "lucide-react";
import { EmptyState } from "../components/EmptyState";
import { ErrorState } from "../components/ErrorState";
import { PaginationBar } from "../components/PaginationBar";
import { CountryBadge } from "../components/CountryBadge";
import { DeviceIcon } from "../components/DeviceIcon";
import { DeleteDialog } from "../components/DeleteDialog";
import { WelcomeEmailButton, WelcomeEmailDialog, WelcomeEmailPanel } from "../components/WelcomeEmail";
import { useToast } from "../components/ToastProvider";
import { useAuth } from "../context/AuthContext";
import { api, userMessage } from "../lib/api";
import { useApi, useDebounced } from "../lib/useApi";
import {
  displayName, formatDate, formatDateTime, formatDayShort, formatFullNumber, formatNumber, initials, timeAgo,
} from "../lib/format";
import styles from "./UsersPage.module.css";

const accountTypes = [
  ["all", "All", UsersRound], ["email", "Email", Mail], ["phone", "Phone", Smartphone],
];
const sortOptions = { newest: "Newest first", oldest: "Oldest first", active: "Last login" };
const avatarColors = [
  "bg-violet-500/15 text-violet-300", "bg-cyan-500/15 text-cyan-300", "bg-rose-500/15 text-rose-300",
  "bg-amber-500/15 text-amber-300", "bg-sky-500/15 text-sky-300", "bg-emerald-500/15 text-emerald-300",
];

function DirectoryControls({ search, type, sort, onSearch, onType, onSort }) {
  return (
    <div className={styles.toolbar}>
      <Input
        size="sm" type="search" variant="bordered" isClearable maxLength={80}
        aria-label="Search users" placeholder="Name, email or phone"
        value={search} onValueChange={onSearch} onClear={() => onSearch("")}
        startContent={<Search size={16} aria-hidden className="mr-1 shrink-0 text-default-500" />}
        classNames={{
          base: styles.search,
          input: "text-sm [&::-webkit-search-cancel-button]:appearance-none",
          inputWrapper: "h-10 border border-foreground/15 bg-content2/50 px-3 shadow-none group-data-[focus=true]:border-primary",
        }}
      />
      <div className={styles.types} role="group" aria-label="Account type">
        {accountTypes.map(([key, label, Icon]) => (
          <button key={key} type="button" aria-pressed={type === key} onClick={() => onType(key)}>
            <Icon size={15} aria-hidden />{label}
          </button>
        ))}
      </div>
      <Dropdown placement="bottom-end">
        <DropdownTrigger>
          <Button size="sm" className={styles.sort} variant="bordered"
            aria-label={"Sort users by " + sortOptions[sort].toLowerCase()}>
            <ArrowDownWideNarrow size={16} aria-hidden />
            <span>{sortOptions[sort]}</span>
            <ChevronDown size={14} aria-hidden className="text-default-500" />
          </Button>
        </DropdownTrigger>
        <DropdownMenu aria-label="Sort users" selectionMode="single" disallowEmptySelection
          selectedKeys={[sort]} onAction={onSort}>
          {Object.entries(sortOptions).map(([key, label]) => <DropdownItem key={key}>{label}</DropdownItem>)}
        </DropdownMenu>
      </Dropdown>
    </div>
  );
}

function DirectoryHeader() {
  return (
    <div className={styles.head} aria-hidden="true">
      <span className={styles.person}>User</span>
      <span className={styles.place}>Location</span>
      <span className={styles.joined}>Joined</span>
      <span className={styles.activity}>Last active</span>
      <span className={styles.library}>Library</span>
      <span className={styles.sessions}>Sessions</span>
      <span className={styles.mail}>Email</span>
    </div>
  );
}

function LoadingRows() {
  return (
    <div aria-hidden="true">
      {Array.from({ length: 8 }, (_, index) => (
        <div className={styles.row} key={index}>
          <div className={styles.person}>
            <span className={styles.avatar + " " + styles.placeholder} />
            <div className="min-w-0 flex-1">
              <span className={styles.placeholder + " h-3 w-1/2"} />
              <span className={styles.placeholder + " mt-2 w-4/5"} />
            </div>
          </div>
          {[styles.place, styles.joined, styles.activity, styles.library].map(column => (
            <div key={column} className={column}>
              <span className={styles.placeholder + " w-3/5"} />
              <span className={styles.placeholder + " mt-2 w-4/5"} />
            </div>
          ))}
          <span className={styles.sessions + " " + styles.placeholder} />
          <span className={styles.mail + " " + styles.placeholder} />
          <span className={styles.menu + " " + styles.placeholder} />
        </div>
      ))}
    </div>
  );
}

function UserRow({ user, configured, allowDelete, onEmail, onDelete }) {
  const navigate = useNavigate();
  const name = displayName(user);
  const contact = [user.email, user.phone].filter(Boolean).join(" · ");
  const profile = "/users/" + user.id;
  const { country, city, region, countryName } = user.location ?? {};
  const lastActive = user.lastSeenAt || user.lastLoginAt;
  const device = [user.browser, user.os].filter(value => value && value !== "Unknown").join(" · ");
  const lastMail = user.welcomeEmail;
  const color = avatarColors[parseInt(user.id.slice(-4), 16) % avatarColors.length] ?? avatarColors[0];
  const sessionLabel = user.activeSessions + " of " + user.sessionCount + " sessions active";

  return (
    <li className={styles.row}>
      <Link className={styles.person} to={profile} title={[user.name, contact].filter(Boolean).join(" · ")}
        aria-label={"Open profile for " + name}>
        <span aria-hidden className={styles.avatar + " " + color}>{initials(user.name, user.email, user.phone)}</span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground">{name}</p>
          <p className={styles.secondary}>
            {user.name ? contact || "No contact details" : user.email && user.phone ? user.phone : "Name not provided"}
          </p>
        </div>
      </Link>
      <div className={styles.place} title={[city, region, countryName].filter(Boolean).join(", ")}>
        <span className="sr-only">Location </span>
        {country || city ? <>
          <CountryBadge code={country} name={city || region || countryName} />
          <p className={styles.secondary}>{[city && region, (city || region) && countryName].filter(Boolean).join(", ")}</p>
        </> : <span className="text-default-500">Unknown</span>}
      </div>
      <div className={styles.joined} title={formatDateTime(user.createdAt)}>
        <span className="sr-only">Joined </span>
        <time dateTime={user.createdAt}>{formatDate(user.createdAt)}</time>
        <p className={styles.secondary}>{timeAgo(user.createdAt)}</p>
      </div>
      <div className={styles.activity} title={[formatDateTime(lastActive), device].filter(Boolean).join(" · ")}>
        <time dateTime={lastActive} className="flex items-center gap-1.5">
          <Clock3 aria-hidden size={13} className={styles.clock} />
          <span className="sr-only">Last active </span>
          <span className="truncate">{lastActive ? timeAgo(lastActive) : "Unknown"}</span>
        </time>
        <div className={styles.secondary + " flex items-center gap-1.5"}>
          {device && <DeviceIcon name={user.device} className="size-3.5 shrink-0" />}
          <span className="truncate">{device || "Unknown device"}</span>
        </div>
      </div>
      <div className={styles.library}>
        <div className="flex items-center gap-3">
          <span title="Liked songs"><Heart size={13} className="text-rose-400" aria-hidden />{formatNumber(user.likedCount)}<span className="sr-only"> liked songs</span></span>
          <span title="Playlists"><ListMusic size={14} className="text-primary" aria-hidden />{formatNumber(user.playlistCount)}<span className="sr-only"> playlists</span></span>
        </div>
        <div className={styles.secondary} title="Listening history events">
          <Activity aria-hidden size={13} />{formatNumber(user.eventCount)} events
        </div>
      </div>
      <div className={styles.sessions} title={sessionLabel}>
        <span className="sr-only">{sessionLabel}</span>
        <span aria-hidden="true" className={styles.badge} data-active={user.activeSessions > 0}>
          {user.activeSessions} / {user.sessionCount}
        </span>
        <span aria-hidden="true" className={styles.mobileSessions}>{sessionLabel}</span>
      </div>
      <div className={styles.mail}>
        <WelcomeEmailButton user={user} configured={configured} onPress={onEmail} />
        {lastMail?.sentAt && lastMail.status !== "unsubscribed" && (
          <p className="mt-1 truncate text-[11px] text-foreground/65" title={formatDateTime(lastMail.sentAt)}>
            {lastMail.source === "automatic" ? "Auto" : "Manual"} · {formatDayShort(lastMail.sentAt)}
          </p>
        )}
      </div>
      <div className={styles.menu}>
        <Dropdown placement="bottom-end">
          <DropdownTrigger>
            <Button size="sm" isIconOnly variant="light" className="size-9 text-foreground/65"
              aria-label={"More actions for " + name}><Ellipsis size={19} aria-hidden /></Button>
          </DropdownTrigger>
          <DropdownMenu aria-label={"Actions for " + name} disabledKeys={allowDelete ? [] : ["delete"]}>
            <DropdownItem key="open" startContent={<UserRound size={16} />} onPress={() => navigate(profile)}>
              View profile
            </DropdownItem>
            <DropdownItem key="delete" color="danger" className="text-danger" startContent={<Trash2 size={16} />}
              description={allowDelete ? undefined : "Disabled by the administrator"}
              onPress={onDelete}>Delete account</DropdownItem>
          </DropdownMenu>
        </Dropdown>
      </div>
    </li>
  );
}

export function UsersPage() {
  const { config } = useAuth();
  const { push } = useToast();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("newest");
  const [type, setType] = useState("all");
  const [selected, setSelected] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [emailDialog, setEmailDialog] = useState(null);
  const q = useDebounced(search.trim());

  const { data, loading, error, refresh } = useApi("/users", {
    params: { page, limit: 20, q, sort, type },
  });

  // Deleting the last account on a page can reduce the number of pages.
  useEffect(() => {
    if (data && page > data.pages) setPage(data.pages);
  }, [data, page]);

  if (error && !data) return <ErrorState message={error} onRetry={refresh} />;

  async function confirmDelete() {
    if (!selected) return;
    setDeleting(true);
    try {
      const result = await api.del(`/users/${selected.id}`, { confirm: "DELETE" });
      push({
        type: "success",
        title: "Account deleted",
        description: `Removed ${formatNumber(result.removed.likedSongs)} likes, ${formatNumber(
          result.removed.playlists
        )} playlists and ${formatNumber(result.removed.historyEvents)} history rows.`,
      });
      setSelected(null);
      refresh();
    } catch (err) {
      push({ type: "error", title: "Delete failed", description: userMessage(err) });
    } finally {
      setDeleting(false);
    }
  }

  const initial = !data;
  const filtered = Boolean(q || type !== "all");
  const countLabel = filtered ? (data?.total === 1 ? "result" : "results") : (data?.total === 1 ? "account" : "accounts");

  function clearFilters() {
    setSearch("");
    setType("all");
    setPage(1);
  }

  return (
    <div className="space-y-4 sm:space-y-5">
      <header className="flex items-center gap-3">
        <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-[28px]">Users</h1>
        <span role="status" className="min-w-0">
          {initial ? <span className={styles.placeholder + " h-6 w-20"}>Loading users</span> : (
            <span className="block truncate rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium tabular-nums text-primary">
              {formatFullNumber(data.total)} {countLabel}
            </span>
          )}
        </span>
        <Button size="sm" variant="flat" onPress={refresh} isDisabled={loading}
          className="ml-auto h-9 min-w-9 gap-2 border border-foreground/10 bg-content2 px-2.5 font-medium sm:px-3"
          aria-label="Refresh users" startContent={<RefreshCw size={15} aria-hidden className={loading ? "motion-safe:animate-spin" : ""} />}>
          <span className="hidden min-[365px]:inline">Refresh</span>
        </Button>
      </header>

      <WelcomeEmailPanel settings={data?.welcomeEmail} refresh={refresh} loading={initial}
        key={data?.welcomeEmail?.setupIssue ?? String(data?.welcomeEmail?.configured)}
        onPreview={() => setEmailDialog({ user: null })} />

      <section className={"surface overflow-hidden " + styles.directory} aria-label="User directory">
        <DirectoryControls search={search} type={type} sort={sort}
          onSearch={value => { setSearch(value); setPage(1); }}
          onType={value => { setType(value); setPage(1); }}
          onSort={value => { setSort(value); setPage(1); }} />
        {error && <div role="alert" className="flex items-center justify-between gap-3 bg-warning/10 px-4 py-2 text-xs">
          <span>Showing previous results. {error}</span>
          <Button size="sm" variant="light" onPress={refresh}>Try again</Button>
        </div>}
        <div aria-busy={loading} className="relative">
          {loading && !initial && <div role="status" className={styles.progress}><span className="sr-only">Updating users</span></div>}
          <DirectoryHeader />
          {initial ? <LoadingRows /> : data.items.length ? (
            <ul aria-label="ZYRAVA users">
              {data.items.map(user => (
                <UserRow key={user.id} user={user} configured={data.welcomeEmail?.configured}
                  allowDelete={config.allowDelete}
                  onEmail={() => setEmailDialog({ user })} onDelete={() => setSelected(user)} />
              ))}
            </ul>
          ) : (
            <EmptyState className="border-0 bg-transparent"
              title={filtered ? "No matching users" : "No users yet"}
              description={filtered ? "Try another name, email or phone number." : "New accounts will appear here when listeners sign up."}
              action={filtered && <Button size="sm" color="primary" variant="flat" onPress={clearFilters}>Clear filters</Button>} />
          )}
        </div>
        {data && (
          <PaginationBar page={data.page} pages={data.pages} total={data.total} limit={data.limit} onChange={setPage} />
        )}
      </section>

      {emailDialog && (
        <WelcomeEmailDialog user={emailDialog.user} settings={data?.welcomeEmail}
          onClose={() => setEmailDialog(null)} refresh={refresh} />
      )}

      <DeleteDialog
        isOpen={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
        title="Delete this account?"
        description={
          selected
            ? `This permanently removes ${selected.email || selected.phone || "the account"} plus its sessions, liked songs, playlists, listening history and cached songs. This cannot be undone.`
            : ""
        }
        confirmWord="DELETE"
        actionLabel="Delete account"
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
