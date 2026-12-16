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
  return (
    <div className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5 border-b border-default-200/30 bg-primary/[0.035] p-4 sm:flex">
      <div className="hidden size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary sm:flex">
        <Mail aria-hidden="true" className="size-5" />
      </div>
      <div className="contents sm:block sm:min-w-0 sm:flex-1">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <h2 className="text-sm font-semibold text-foreground">Welcome-back email</h2>
          <span className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${
            automatic ? "text-emerald-700 dark:text-emerald-400" : "text-default-500"
          }`}>
            <span className="size-1.5 rounded-full bg-current" />
            {!settings?.configured ? "Unavailable" : automatic ? "Automatic" : "Manual only"}
          </span>
        </div>
        <p className="col-span-2 row-start-2 text-xs leading-5 text-foreground/70 sm:mt-1">
          {!settings ? "Update the admin API to enable email." : !settings.configured
            ? "Configure email delivery on the server to enable sending."
            : automatic ? `Listeners get one email after more than ${settings.days} days away. You can also send it manually.`
            : "Automatic emails are off. You can still email individual listeners."}
        </p>
      </div>
      <Button size="sm" variant="flat" isDisabled={!settings} onPress={onPreview}
        aria-label="Preview welcome-back email" startContent={<Eye aria-hidden="true" className="size-4" />}>
        Preview
      </Button>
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
};

export function WelcomeEmailButton({ user, configured, onPress }) {
  const info = user.welcomeEmail;
  const state = info?.status ?? (user.email ? "ready" : "no_email");
  const unavailable = state === "no_email" || state === "unsubscribed";
  const reason = blocked[state] || (!configured && "Email delivery is unavailable");
  const Icon = unavailable ? MailX : info?.sentAt ? MailCheck : Mail;
  const label = { sent: "Sent", sending: "Sending", failed: "Retry", no_email: "No email", unsubscribed: "Opted out" }[state] ?? (
    <>Send<span className="hidden sm:inline"> email</span></>
  );
  const hint = reason || (state === "failed" ? "The last send was unsuccessful" : "Send welcome-back email");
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
  const [error, setError] = useState("");
  const previous = lastSend(user?.welcomeEmail);

  async function send() {
    if (active.current || !user || !settings?.configured) return;
    active.current = true;
    setSending(true);
    setError("");
    try {
      await api.post(`/users/${user.id}/welcome-email`, { confirm: "SEND", expectedEmail: user.email });
      push({ type: "success", title: "Welcome-back email sent", description: user.email });
      onClose();
    } catch (err) {
      setError({
        409: "The address or sending status changed. Close this preview and check the user again.",
        422: "Check the email address on this account.",
        502: "The mail service didn’t confirm the send. Check the delivery status before retrying.",
        503: "Email is unavailable. Check the server’s email settings.",
      }[err.status] || userMessage(err));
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
            {user.lastSeenAt && `Last active ${timeAgo(user.lastSeenAt)}. `}{previous || "No previous reminders."}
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
            <Button variant="light" onPress={onClose} isDisabled={sending}>{user ? "Cancel" : "Close"}</Button>
            {user && (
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
