import { useRef, useState } from "react";
import {
  Button, Modal, ModalBody, ModalContent, ModalFooter, ModalHeader,
} from "@heroui/react";
import { Eye, Mail, MailCheck, MailX, Send } from "lucide-react";
import { api, userMessage } from "../lib/api";
import { formatDateTime, timeAgo } from "../lib/format";
import { useToast } from "./ToastProvider";

export function WelcomeEmailPanel({ settings, onPreview }) {
  const automatic = settings?.automatic;
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState(null);

  async function checkConnection() {
    if (checking || !settings?.configured) return;
    setChecking(true);
    setResult(null);
    try {
      const { verified } = await api.post("/users/welcome-email/check", {});
      if (!verified) throw new Error();
      setResult({ ok: true, text: "Mail server connected. No email was sent." });
    } catch (error) {
      const text = error.status === 404 ? "Update zyrava-server to enable connection checks."
        : error.mailIssue && error.mailIssue !== "unconfirmed" ? deliveryMessage(error.mailIssue)
        : error.status === 429 ? userMessage(error) : "Couldn’t verify the mail connection. Check the server settings.";
      setResult({ ok: false, text });
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="flex flex-col gap-3 border-b border-default-200/30 bg-primary/[0.035] p-4 sm:flex-row sm:items-center">
      <div className="hidden size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary sm:flex">
        <Mail aria-hidden="true" className="size-5" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <h2 className="text-sm font-semibold text-foreground">Welcome-back email</h2>
          <span className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${
            automatic ? "text-emerald-700 dark:text-emerald-400" : "text-default-500"
          }`}>
            <span className="size-1.5 rounded-full bg-current" />
            {!settings?.configured ? "Unavailable" : automatic ? "Automatic" : "Manual only"}
          </span>
        </div>
        <p className="mt-1 text-xs leading-5 text-foreground/70">
          {!settings ? "Update the admin API to enable email." : !settings.configured
            ? "Configure email delivery on the server to enable sending."
            : automatic ? `Listeners get one email after more than ${settings.days} days away. You can also send it manually.`
            : "Automatic emails are off. You can still email individual listeners."}
        </p>
        {result && <p role="status" className={`mt-1 break-words text-xs leading-5 ${result.ok ? "text-emerald-700 dark:text-emerald-400" : "text-danger"}`}>
          {result.text}
        </p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="bordered" isDisabled={!settings?.configured || checking}
          isLoading={checking} onPress={checkConnection}>
          {checking ? "Checking…" : "Test connection"}
        </Button>
        <Button size="sm" variant="flat" isDisabled={!settings} onPress={onPreview}
          aria-label="Preview welcome-back email" startContent={<Eye aria-hidden="true" className="size-4" />}>
          Preview
        </Button>
      </div>
    </div>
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

const issues = {
  render_smtp: "Render couldn’t reach the mail server. On Render Free, enable the admin email relay.",
  relay_missing: "The email function is missing. Deploy the latest zyrava-admin project on Vercel.",
  relay_config: "Set ADMIN_WELCOME_RELAY_SECRET in the admin project on Vercel and redeploy it.",
  relay_auth: "Check that the relay secret matches on Render and Vercel and the function is reachable.",
  smtp_config: "Check the admin project’s SMTP settings in Vercel and redeploy it.",
  smtp_connect: "The mail server couldn’t be reached. Check the SMTP host, port and network access.",
  smtp_tls: "The secure mail connection failed. Check the SMTP host and TLS port.",
  smtp_auth: "Mail sign-in failed. Check the SMTP account and its app password.",
  smtp_recipient: "The mail provider rejected this recipient. Check the email address.",
  smtp_rejected: "The mail provider rejected the message. Check the sender’s account and sending limits.",
  smtp_busy: "The mail provider temporarily refused the send. Try again later.",
  unconfirmed: "Delivery is uncertain. Check the sender’s Sent folder before trying again.",
};

function deliveryMessage(code) {
  return Object.hasOwn(issues, code) ? issues[code] : issues.unconfirmed;
}

function sendError(error) {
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
  const reason = blocked[state] || (!configured && "Email delivery is unavailable");
  const Icon = unavailable ? MailX : info?.sentAt ? MailCheck : Mail;
  const label = {
    sent: "Sent", sending: "Sending", checking: "Check",
    failed: info?.issue === "unconfirmed" ? "Check" : "Retry",
    no_email: "No email", unsubscribed: "Opted out",
  }[state] ?? (
    <>Send<span className="hidden sm:inline"> email</span></>
  );
  const hint = reason || (state === "failed" ? deliveryMessage(info.issue) : "Send welcome-back email");
  return (
    <span className="inline-flex" title={[hint, lastSend(info)].filter(Boolean).join(" · ")}>
      <Button size="sm" variant="flat" color={reason ? "default" : "primary"}
        className={`w-[52px] min-w-0 gap-1 px-2 sm:w-auto sm:min-w-[74px] ${reason ? "" : "text-violet-800 dark:text-violet-300"}`}
        aria-label={`${hint} — ${user.email || user.name || "listener"}`}
        isDisabled={Boolean(reason)} isLoading={state === "sending"} onPress={onPress}>
        {state !== "sending" && <Icon className={unavailable ? "size-4" : "hidden size-4 sm:block"} aria-hidden="true" />}
        <span className={unavailable || state === "sending" ? "hidden sm:inline" : ""}>{label}</span>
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

  async function send() {
    if (active.current || error || !user || !settings?.configured) return;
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
          <h2 className="font-display text-lg">{user ? "Send welcome-back email?" : "Welcome-back email"}</h2>
          {user && <p className="break-all text-sm font-normal"><span className="text-default-500">To </span>{user.email}</p>}
          {user && <p className="text-xs font-normal text-foreground/70">
            {user.lastSeenAt && `Last active ${timeAgo(user.lastSeenAt)}. `}{previous || "No confirmed reminders."}
          </p>}
          {!error && user?.welcomeEmail?.issue && <p className="text-xs font-normal text-warning-700 dark:text-warning-400">
            {deliveryMessage(user.welcomeEmail.issue)}
          </p>}
        </ModalHeader>
        <ModalBody>
          <article className="rounded-2xl border border-default-200/40 bg-content2/50 p-4 text-sm leading-relaxed">
            <h3 className="mb-3 border-b border-default-200/40 pb-3 font-semibold">{settings.subject}</h3>
            <p className="whitespace-pre-line">{settings.text}</p>
          </article>
          <p className="text-xs leading-5 text-foreground/70">
            Replies go to {settings.replyTo}. Each email includes an unsubscribe link.
          </p>
        </ModalBody>
        <ModalFooter className="flex-col">
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="light" onPress={onClose} isDisabled={sending}>{user && !error ? "Cancel" : "Close"}</Button>
            {user && !error && (
              <Button color="primary" isLoading={sending} isDisabled={sending || !settings.configured}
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
