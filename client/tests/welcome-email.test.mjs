import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import test from "node:test";
import nodemailer from "nodemailer";
import handler from "../api/welcome-email.mjs";

// A synthetic account and a fake transport only. Tests never contact an SMTP provider.
const secret = randomUUID();
const account = {
  ADMIN_WELCOME_RELAY_SECRET: secret, SMTP_HOST: "smtp.gmail.com", SMTP_PORT: "465",
  SMTP_USER: "team@example.test", SMTP_PASSWORD: "test only fake pass",
};
const url = "https://admin.example.test/api/welcome-email";
function payload(fields = {}) {
  return {
    issuedAt: Date.now(), deliveryId: randomUUID(), to: "listener@example.test",
    subject: "Welcome back", html: "<p>Welcome back</p>", text: "Welcome back",
    unsubscribe: `<https://api.example.test/api/admin/welcome-back/unsubscribe/${"a".repeat(24)}.${"b".repeat(43)}>`,
    ...fields,
  };
}
function request(mail, key = secret) {
  const body = JSON.stringify(mail);
  const signature = createHmac("sha256", key).update("zyrava-welcome-v1\n").update(body).digest("hex");
  return new Request(url, { method: "POST", body, headers: { "X-Zyrava-Signature": signature } });
}
function mailbox(t, fail) {
  Object.assign(process.env, account);
  const calls = { options: [], sent: [], checks: 0 };
  t.mock.method(nodemailer, "createTransport", options => {
    calls.options.push(options);
    return {
      async verify() { calls.checks++; if (fail) throw fail; return true; },
      async sendMail(mail) {
        calls.sent.push(mail);
        if (fail) throw fail;
        return { accepted: [mail.to] };
      },
      close() {},
    };
  });
  return calls;
}

test("only a fresh signed, single-recipient request can reach the mailer", async t => {
  const calls = mailbox(t);
  assert.equal((await handler.fetch(new Request(url))).status, 405);
  assert.equal((await handler.fetch(new Request(url, { method: "POST" }))).status, 401);
  assert.equal((await handler.fetch(request(payload(), randomUUID()))).status, 401);
  for (const diff of [-120000, 120000]) {
    assert.equal((await handler.fetch(request(payload({ issuedAt: Date.now() + diff })))).status, 401);
  }
  for (const fields of [
    { to: "a@example.test,b@example.test" }, { subject: "a\r\nb" }, { unsubscribe: "invalid" },
    { deliveryId: "invalid" },
  ]) assert.equal((await handler.fetch(request(payload(fields)))).status, 400);
  assert.equal((await handler.fetch(request(payload({ html: "x".repeat(17000) })))).status, 413);
  process.env.SMTP_PASSWORD = "";
  assert.equal((await handler.fetch(request(payload()))).status, 503);
  process.env.ADMIN_WELCOME_RELAY_SECRET = "";
  assert.equal((await handler.fetch(request(payload()))).status, 503);
  assert.equal(calls.options.length, 0);
});

test("connection checks send nothing and delivery waits for SMTP with a fixed envelope", async t => {
  const calls = mailbox(t);
  const check = { verifyOnly: true, issuedAt: Date.now(), deliveryId: randomUUID() };
  const connection = await handler.fetch(request(check));
  assert.deepEqual(await connection.json(), { verified: true, deliveryId: check.deliveryId });
  assert.equal(calls.checks, 1);
  assert.equal(calls.sent.length, 0);
  assert.equal(calls.options[0].auth.pass, "testonlyfakepass");
  assert.equal(calls.options[0].secure, true);

  Object.assign(process.env, { SMTP_HOST: "smtp.example.test", SMTP_PORT: "587" });
  const mail = payload({ bcc: "other@example.test", from: "untrusted@example.test", attachments: [{}] });
  const replies = await Promise.all([handler.fetch(request(mail)), handler.fetch(request(mail))]);
  for (const res of replies) {
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { accepted: true, deliveryId: mail.deliveryId });
  }
  assert.equal(calls.sent.length, 1);
  const [sent] = calls.sent;
  assert.equal(sent.to, mail.to);
  assert.equal(sent.headers["List-Unsubscribe"], mail.unsubscribe);
  assert.equal(sent.from, "ZYRAVA <team@example.test>");
  assert.equal(sent.messageId, `<${mail.deliveryId}@example.test>`);
  assert(!sent.attachments && !sent.bcc);
  assert.equal(calls.options[1].auth.pass, account.SMTP_PASSWORD);
  assert.equal(calls.options[1].requireTLS, true);
  assert.equal(calls.options[1].disableUrlAccess, true);
  assert.equal(calls.options[1].disableFileAccess, true);
});

test("SMTP diagnostics are reduced to safe, actionable categories", async t => {
  const failure = new Error("Private diagnostics with recipient details");
  mailbox(t, failure);
  for (const [details, issue] of [
    [{ code: "EAUTH" }, "smtp_auth"], [{ code: "ETLS" }, "smtp_tls"],
    [{ command: "CONN" }, "smtp_connect"], [{ command: "RCPT TO", responseCode: 550 }, "smtp_recipient"],
    [{ responseCode: 421 }, "smtp_busy"], [{ responseCode: 554 }, "smtp_rejected"],
    [{ code: "ECONNRESET" }, "unconfirmed"],
  ]) {
    Object.assign(failure, { code: undefined, responseCode: undefined, command: undefined }, details);
    const res = await handler.fetch(request(payload()));
    assert.equal(res.status, 502);
    assert.deepEqual(await res.json(), { issue });
  }
});
