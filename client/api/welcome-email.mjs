import { createHmac, timingSafeEqual } from "node:crypto";
import nodemailer from "nodemailer";

// Only the ZYRAVA server signs requests. The admin browser never calls this route.
const windowMs = 60_000;
const inFlight = new Map();
const address = /^[^\s@<>,;:"\\]+@[^\s@<>,;:"\\]+\.[^\s@<>,;:"\\]+$/;

function reply(status, body) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

function smtpConfig() {
  const user = process.env.SMTP_USER?.trim();
  const host = process.env.SMTP_HOST?.trim().toLowerCase() || "smtp.gmail.com";
  const port = Number(process.env.SMTP_PORT || 465);
  const password = process.env.SMTP_PASSWORD;
  if (!user || !address.test(user) || !password || ![465, 587].includes(port)) return null;
  // Google displays app passwords in groups. Other SMTP passwords may contain spaces.
  const gmail = host === "smtp.gmail.com" || host === "smtp.googlemail.com";
  const pass = gmail ? password.replace(/\s/g, "") : password;
  if (!pass) return null;
  return {
    host, port, auth: { user, pass }, secure: port === 465, requireTLS: port === 587,
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000,
    disableFileAccess: true, disableUrlAccess: true,
  };
}

function validMessage(mail) {
  if (typeof mail.deliveryId !== "string" || !/^[0-9a-f-]{32,64}$/.test(mail.deliveryId)) return false;
  if (mail.verifyOnly === true) return true;
  return typeof mail.to === "string" && mail.to.length <= 254 && address.test(mail.to) &&
    typeof mail.subject === "string" && !/[\r\n]/.test(mail.subject) &&
    typeof mail.text === "string" && typeof mail.html === "string" &&
    /^<https:\/\/[^<>\s]+\/api\/admin\/welcome-back\/unsubscribe\/[a-f0-9]{24}\.[\w-]{43}>$/.test(mail.unsubscribe);
}

// Only return known categories. SMTP replies can contain credentials or addresses.
function failure(error) {
  if (error?.code === "EAUTH") return "smtp_auth";
  if (error?.code === "ETLS") return "smtp_tls";
  if (error?.responseCode >= 400 && error.responseCode < 500) return "smtp_busy";
  if (error?.command === "RCPT TO" || error?.rejected?.length) return "smtp_recipient";
  if (error?.responseCode >= 500) return "smtp_rejected";
  if (error?.command === "CONN" || ["EDNS", "ECONNECTION"].includes(error?.code)) return "smtp_connect";
  return "unconfirmed";
}

async function deliver(mail, config) {
  const transport = nodemailer.createTransport(config);
  const sender = config.auth.user;
  try {
    if (mail.verifyOnly === true) {
      await transport.verify();
      return { verified: true, deliveryId: mail.deliveryId };
    }
    // Build the envelope explicitly. Never accept transport, attachment or header options.
    const result = await transport.sendMail({
      from: `ZYRAVA <${sender}>`, to: mail.to, replyTo: "zyrava00@gmail.com",
      messageId: `<${mail.deliveryId}@${sender.split("@")[1]}>`,
      subject: mail.subject, text: mail.text, html: mail.html,
      headers: {
        "List-Unsubscribe": mail.unsubscribe,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
    });
    if (!result.accepted?.length) return { issue: "smtp_recipient" };
    return { accepted: true, deliveryId: mail.deliveryId };
  } catch (error) {
    return { issue: failure(error) };
  } finally {
    transport.close();
  }
}

export default {
  async fetch(request) {
    if (request.method !== "POST") return reply(405, { issue: "method" });
    const secret = process.env.ADMIN_WELCOME_RELAY_SECRET?.trim();
    if (!secret || secret.length < 32) return reply(503, { issue: "relay_config" });
    const signature = request.headers.get("x-zyrava-signature");
    if (!/^[a-f0-9]{64}$/.test(signature)) return reply(401, { issue: "relay_auth" });
    if (Number(request.headers.get("content-length")) > 16384) return reply(413, { issue: "size" });
    const body = await request.text();
    if (Buffer.byteLength(body) > 16384) return reply(413, { issue: "size" });
    const mac = createHmac("sha256", secret).update("zyrava-welcome-v1\n").update(body).digest();
    if (!timingSafeEqual(mac, Buffer.from(signature, "hex"))) return reply(401, { issue: "relay_auth" });

    let mail;
    try { mail = JSON.parse(body); } catch { return reply(400, { issue: "payload" }); }
    const now = Date.now();
    if (!Number.isSafeInteger(mail?.issuedAt) || Math.abs(now - mail.issuedAt) > windowMs) {
      return reply(401, { issue: "relay_auth" });
    }
    if (!validMessage(mail)) return reply(400, { issue: "payload" });
    const config = smtpConfig();
    if (!config) return reply(503, { issue: "smtp_config" });

    // MongoDB owns the cross-instance send lease. Coalesce repeated copies of
    // the same signed request on this instance, including concurrent retries.
    for (const [key, value] of inFlight) if (value.until < now) inFlight.delete(key);
    if (!inFlight.has(signature)) {
      inFlight.set(signature, { until: mail.issuedAt + windowMs, result: deliver(mail, config) });
    }
    const result = await inFlight.get(signature).result;
    return reply(result.issue ? 502 : 200, result);
  },
};
