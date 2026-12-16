import { useRef, useState } from "react";
import {
  Button, Modal, ModalBody, ModalContent, ModalFooter, ModalHeader,
} from "@heroui/react";
import { Eye, Mail, MailCheck, MailX, Plug, Send } from "lucide-react";
import { api, userMessage } from "../lib/api";
import { formatDateTime, timeAgo } from "../lib/format";
import { deliveryMessage, setupMessage, useMailCheck } from "../lib/useMailCheck";
import { useToast } from "./ToastProvider";

export function WelcomeEmailPanel({ settings, onPreview, refresh, loading }) {
  const automatic = settings?.automatic;
  const setup = setupMessage(settings);
  const { checking, result, checkConnection } = useMailCheck("/users/welcome-email/check", setup, refresh);

  return (
    <section aria-label="Welcome-back email" aria-busy={loading}
      className="surface grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-3 overflow-hidden border-primary/20 bg-gradient-to-r from-primary/10 via-primary/[0.035] to-transparent p-3.5 sm:gap-x-4 sm:px-5 sm:py-4 md:grid-cols-[auto_minmax(0,1fr)_auto]">
      <MailArtwork />
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <h2 className="text-sm font-semibold text-foreground sm:text-base">Welcome-back email</h2>
          {loading ? <span aria-hidden className="h-5 w-[85px] rounded-full bg-foreground/[.085] motion-safe:animate-pulse" /> : (
            <span className={"inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium " +
              (setup ? "bg-warning/10 text-warning" : automatic ? "bg-emerald-500/10 text-emerald-400" : "bg-foreground/[.07] text-foreground/75")}>
              <span aria-hidden className="size-1.5 rounded-full bg-current" />
              {setup ? "Setup required" : automatic ? "Automatic" : "Manual only"}
            </span>
          )}
        </div>
        {loading ? (
          <span aria-hidden className="mt-1 flex h-[1.125rem] items-center sm:h-5">
            <span className="h-3 w-4/5 max-w-56 rounded-lg bg-foreground/[.085] motion-safe:animate-pulse" />
          </span>
        ) : (
          <p className="mt-1 text-xs leading-[1.125rem] text-foreground/70 [overflow-wrap:anywhere] sm:text-[13px] sm:leading-5">
            {setup || (automatic ? "Sent once after " + settings.days + "+ days away."
              : "Automatic reminders are off. You can still email individual listeners.")}
          </p>
        )}
        {result && (
          <p role="status" className={"mt-1 break-words text-xs leading-5 " + (result.ok ? "text-emerald-400" : "text-danger")}>
            {result.text === setup ? "Connection check failed. Complete the setup above and try again." : result.text}
          </p>
        )}
      </div>
      <div className="col-span-2 flex items-center gap-2 md:col-span-1">
        <Button size="sm" variant="bordered" isDisabled={loading || checking} className="h-9 flex-1 gap-1.5 border border-foreground/15 px-2.5 font-medium md:flex-none"
          startContent={!checking && <Plug size={15} aria-hidden className="hidden shrink-0 min-[360px]:inline" />} isLoading={checking} onPress={checkConnection}>
          {checking ? "Checking…" : "Test connection"}
        </Button>
        <Button size="sm" variant="flat" isDisabled={!settings} onPress={onPreview} color="primary"
          className="h-9 flex-1 gap-1.5 bg-primary/15 px-3 font-semibold text-primary md:flex-none"
          aria-label="Preview welcome-back email" startContent={<Eye aria-hidden size={15} />}>
          Preview
        </Button>
      </div>
    </section>
  );
}

function MailArtwork() {
  return (
    <svg aria-hidden="true" viewBox="0 0 108 80" fill="none" className="w-14 min-[400px]:w-[4.25rem] sm:w-24">
      <defs>
        <linearGradient id="welcome-sleeve" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#d4c6ff" /><stop offset="1" stopColor="#7c51e9" />
        </linearGradient>
        <linearGradient id="welcome-fold" x1="0" y1="0" x2="1" y2="0">
          <stop stopColor="#8965ea" /><stop offset="1" stopColor="#b9a1f8" />
        </linearGradient>
      </defs>
      <ellipse cx="54" cy="69" rx="37" ry="5" fill="#120d2c" opacity=".45" />
      <g transform="rotate(-9 54 42)">
        <path d="M21 32 49 12q5-4 10 0l28 20v31a5 5 0 0 1-5 5H26a5 5 0 0 1-5-5Z" fill="#6740b1" />
        <circle cx="54" cy="32" r="26" fill="#221a45" stroke="#8566ce" strokeWidth="1.5" />
        {[15, 18, 21].map(r => <circle key={r} cx="54" cy="32" r={r} stroke="#645094" strokeWidth=".7" />)}
        <path d="M34 22A22 22 0 0 1 47 11m26 9a22 22 0 0 1 3 13" stroke="#ccc1fe" strokeLinecap="round" strokeWidth="2" />
        <circle cx="54" cy="32" r="10.5" fill="#6ce1ec" />
        <circle cx="54" cy="32" r="3" fill="#2e2466" />
        <path d="M21 31 54 53 87 31v32a5 5 0 0 1-5 5H26a5 5 0 0 1-5-5Z" fill="url(#welcome-sleeve)" />
        <path d="m22 66 28-18q4-3 8 0l28 18q-1 2-5 2H27q-4 0-5-2Z" fill="url(#welcome-fold)" />
        <path d="m22 66 28-18q4-3 8 0l28 18" stroke="#cdbaff" strokeWidth="1.4" />
      </g>
      <path d="m12 19 1.8 5.2L19 26l-5.2 1.8L12 33l-1.8-5.2L5 26l5.2-1.8ZM90 8l1.2 3.8L95 13l-3.8 1.2L90 18l-1.2-3.8L85 13l3.8-1.2Z" fill="#cfbfff"/>
      <path d="m98 32 2 10q-1-1-4 0c-5 2-2 6 2 5q4-1 3-5l-1-5 5-3-.5-4Z" fill="#6ce1ec"/>
    </svg>
  );
}

function lastSend(info) {
  if (!info?.sentAt) return null;
  return `${info.source === "automatic" ? "Sent automatically" : "Sent manually"} on ${formatDateTime(info.sentAt)}`;
}

const blocked = {
  no_email: "No valid email address on this account",
  unsubscribed: "Unsubscribed from welcome-back emails",
  sending: "A welcome-back email is being sent",
  sent: "Email sent. Wait a minute before resending.",
  checking: "Wait a minute and check the sender’s Sent folder before trying again.",
};

function sendError(error) {
  if (error.mailIssue) return deliveryMessage(error.mailIssue);
  if (!error.status || [502, 504].includes(error.status)) return deliveryMessage(error.mailIssue);
  return {
    409: "The address or sending status changed. Close this preview and check the user again.",
    422: "Check the email address on this account.",
    503: "Check the server’s email settings and the sender’s Sent folder before retrying.",
  }[error.status] || userMessage(error);
}

export function WelcomeEmailButton({ user, configured, onPress }) {
  const info = user.welcomeEmail;
  const state = info?.status ?? (user.email ? "ready" : "no_email");
  const unavailable = state === "no_email" || state === "unsubscribed";
  const reason = blocked[state];
  const Icon = unavailable ? MailX : info?.sentAt ? MailCheck : Mail;
  const label = {
    sent: "Sent", sending: "Sending", checking: "Check sent",
    failed: info?.issue === "unconfirmed" ? "Check sent" : "Retry",
    no_email: "No email", unsubscribed: "Opted out",
  }[state] ?? "Send email";
  const hint = reason || (!configured ? "Review email setup and preview the message"
    : state === "failed" ? deliveryMessage(info.issue) : "Send welcome-back email");
  const tone = state === "sent" ? "text-emerald-400 bg-emerald-500/10"
    : unavailable || state === "sending" ? "text-foreground/55 bg-foreground/[0.045]"
    : state === "failed" || state === "checking" ? "text-warning bg-warning/10"
    : "text-primary bg-primary/10";
  return (
    <span className="block" title={[hint, lastSend(info)].filter(Boolean).join(" · ")}>
      <Button size="sm" variant="flat"
        className={"h-9 w-full min-w-0 gap-1.5 px-2 font-medium data-[disabled=true]:opacity-100 sm:h-8 " + tone}
        aria-label={label + " — " + (user.email || user.name || "listener")} aria-description={hint}
        isDisabled={Boolean(reason)} isLoading={state === "sending"} onPress={onPress}>
        {state !== "sending" && <Icon className="size-3.5 shrink-0" aria-hidden />}
        {label}
      </Button>
    </span>
  );
}

export function WelcomeEmailDialog({ user, settings, onClose, refresh }) {
  const { push } = useToast();
  const active = useRef(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const previous = lastSend(user?.welcomeEmail);
  const setup = setupMessage(settings);
  const canSend = user && !setup && !error;

  async function send() {
    if (active.current || !canSend) return;
    active.current = true;
    setSending(true);
    try {
      await api.post(`/users/${user.id}/welcome-email`, { confirm: "SEND", expectedEmail: user.email });
      push({ type: "success", title: "Welcome-back email sent", description: user.email });
      onClose();
    } catch (err) {
      setError(sendError(err));
    } finally {
      active.current = false;
      setSending(false);
      refresh();
    }
  }

  return (
    <Modal isOpen onClose={onClose} size="lg" scrollBehavior="inside" backdrop="blur"
      isDismissable={!sending} isKeyboardDismissDisabled={sending} hideCloseButton={sending}
      classNames={{ base: "border border-default-200/30 bg-content1" }}>
      <ModalContent>
        <ModalHeader className="flex-col gap-1.5 pr-10">
          <h2 className="font-display text-lg">{user && !setup ? "Send welcome-back email?" : "Welcome-back email"}</h2>
          {user && <p className="break-all text-sm font-normal"><span className="text-default-500">To </span>{user.email}</p>}
          {user && <p className="text-xs font-normal text-foreground/70">
            {user.lastSeenAt && `Last active ${timeAgo(user.lastSeenAt)}. `}{previous || "No confirmed reminders."}
          </p>}
          {!setup && !error && user?.welcomeEmail?.issue && <p className="text-xs font-normal text-warning-700 dark:text-warning-400">
            {deliveryMessage(user.welcomeEmail.issue)}
          </p>}
        </ModalHeader>
        <ModalBody>
          {setup && <p role="status" className="rounded-xl bg-warning/10 p-3 text-sm leading-5 [overflow-wrap:anywhere]">
            <strong className="mb-1 block">Set up email before sending</strong>
            {setup}
          </p>}
          {settings && <article className="rounded-2xl border border-default-200/40 bg-content2/50 p-4 text-sm leading-relaxed">
            <h3 className="mb-3 border-b border-default-200/40 pb-3 font-semibold">{settings.subject}</h3>
            <p className="whitespace-pre-line">{settings.text}</p>
          </article>}
          {settings && <p className="text-xs leading-5 text-foreground/70">
            Replies go to {settings.replyTo}. Each email includes an unsubscribe link.
          </p>}
        </ModalBody>
        <ModalFooter className="flex-col">
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="light" onPress={onClose} isDisabled={sending}>{canSend ? "Cancel" : "Close"}</Button>
            {canSend && (
              <Button color="primary" isLoading={sending} isDisabled={sending}
                startContent={!sending && <Send aria-hidden="true" className="size-4" />} onPress={send}>
                {sending ? "Sending…" : "Send email"}
              </Button>
            )}
          </div>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
