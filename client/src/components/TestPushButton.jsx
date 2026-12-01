import { useEffect, useRef, useState } from "react";
import { Button, Tooltip } from "@heroui/react";
import { BellRing } from "lucide-react";
import { api } from "../lib/api";
import { useToast } from "./ToastProvider";

export function TestPushButton() {
  const [sending, setSending] = useState(false);
  const active = useRef(null);
  const { push } = useToast();
  useEffect(() => () => active.current?.abort(), []);

  async function sendTest() {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setSending(true);
    const options = { signal: controller.signal };
    try {
      let job = await api.post("/push/test", {}, options);
      while (job.running && !controller.signal.aborted) {
        await new Promise(resolve => setTimeout(resolve, 1500));
        job = await api.get("/push/test", options);
      }
      if (controller.signal.aborted) return;
      push({ type: job.failed ? "error" : "success", title: "Test broadcast finished",
        description: `Accepted by push service: ${job.accepted}. Expired: ${job.expired}. Failed: ${job.failed}.` });
    } catch (error) {
      if (!controller.signal.aborted) push({ type: "error", title: "Test broadcast status unavailable", description: error.message });
    } finally {
      active.current = null;
      if (!controller.signal.aborted) setSending(false);
    }
  }
  return <Tooltip content="Send a test push to all subscribed user devices">
    <Button size="sm" variant="flat" color="secondary" isLoading={sending} isDisabled={sending}
      onPress={sendTest} aria-label="Send test push to all subscribed devices" className="min-w-9 px-2 sm:px-3">
      {!sending && <BellRing aria-hidden="true" className="size-4" />}
      <span className="hidden sm:inline">{sending ? "Sending…" : "Send test push"}</span>
    </Button>
  </Tooltip>;
}
