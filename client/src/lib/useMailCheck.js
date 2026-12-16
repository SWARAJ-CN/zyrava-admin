import { useState } from "react";
import { api, userMessage } from "./api";

const setupMessages = {
  relay_key_short: "ADMIN_WELCOME_RELAY_SECRET is too short on Render. Set the same random value of at least 32 characters on Render and Vercel, then redeploy both.",
  relay_key_missing: "Set ADMIN_WELCOME_RELAY_SECRET on Render to match the production value in zyrava-admin on Vercel. Then redeploy the server.",
  api_url: "Set ZYRAVA_API_URL to the public HTTPS address of zyrava-server so unsubscribe links work.",
  admin_setup: "Complete the admin sign-in settings on zyrava-server.",
  direct_user: "Set SMTP_USER to a valid sender email on zyrava-server.",
  direct_host: "Set SMTP_HOST on zyrava-server.",
  direct_password: "Set SMTP_PASSWORD on zyrava-server. Use an app password for Gmail.",
  direct_port: "Check SMTP_PORT on zyrava-server. Gmail supports 465 and 587.",
};

export function setupMessage(settings) {
  if (!settings) return "Update the admin API to enable email.";
  if (settings.configured) return "";
  return Object.hasOwn(setupMessages, settings.setupIssue) ? setupMessages[settings.setupIssue]
    : "Check email settings on zyrava-server. For Render Free, use the same relay secret of at least 32 characters on Render and Vercel.";
}

const issues = {
  render_smtp: "Render couldn’t reach the mail server. On Render Free, enable the admin email relay.",
  relay_missing: "The email function is missing. Deploy the latest zyrava-admin project on Vercel.",
  relay_config: "Set ADMIN_WELCOME_RELAY_SECRET in the admin project on Vercel and redeploy it.",
  relay_auth: "Check that the relay secret matches on Render and Vercel and the function is reachable.",
  relay_outdated: "Deploy the latest zyrava-admin to Vercel. The email relay may still be running the welcome-only version.",
  relay_payload: "The relay rejected the email format. Check that zyrava-admin and zyrava-server are both up to date.",
  relay_unavailable: "The admin email relay didn’t respond. Check its Vercel deployment and connection.",
  smtp_config: "Check the admin project’s SMTP settings in Vercel and redeploy it.",
  smtp_connect: "The mail server couldn’t be reached. Check the SMTP host, port and network access.",
  smtp_tls: "The secure mail connection failed. Check the SMTP host and TLS port.",
  smtp_auth: "Mail sign-in failed. Check the SMTP account and its app password.",
  smtp_recipient: "The mail provider rejected this recipient. Check the email address.",
  smtp_rejected: "The mail provider rejected the message. Check the sender’s account and sending limits.",
  smtp_busy: "The mail provider temporarily refused the send. Try again later.",
  unconfirmed: "Delivery is uncertain. Check the sender’s Sent folder before trying again.",
};

export function deliveryMessage(code) {
  if (Object.hasOwn(setupMessages, code)) return setupMessages[code];
  return Object.hasOwn(issues, code) ? issues[code] : issues.unconfirmed;
}

export function mailChannel(channel) {
  return channel === "relay" ? "Admin relay" : channel === "smtp" ? "Direct SMTP" : "";
}

export function useMailCheck(path, setup = "", refresh) {
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState(null);

  async function checkConnection() {
    if (checking) return;
    setChecking(true);
    setResult(null);
    try {
      const { verified, channel } = await api.post(path, {});
      if (verified !== true) throw new Error();
      const label = mailChannel(channel) || "Mail server";
      setResult({ ok: true, text: label + " connected. No email was sent." });
      if (setup) refresh?.();
    } catch (error) {
      const text = error.status === 404 ? "Update zyrava-server to enable connection checks."
        : error.mailIssue && error.mailIssue !== "unconfirmed" ? deliveryMessage(error.mailIssue)
        : error.status === 429 ? userMessage(error) : setup || "Couldn’t verify the mail connection. Check the server settings.";
      setResult({ ok: false, text });
    } finally {
      setChecking(false);
    }
  }

  return { checking, result, checkConnection };
}
