import { useState } from "react";
import { Button } from "@heroui/react";
import { prepareThumbnail } from "../lib/prepareThumbnail";
import { api, userMessage } from "../lib/api";
import { useToast } from "./ToastProvider";

export function ShareArtworkEditor({ disabled, custom, onSaved }) {
  const [preview, setPreview] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { push } = useToast();
  async function select(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setPreview(""); setError(""); setBusy(true);
    try { setPreview(await prepareThumbnail(file)); }
    catch (err) { setError(userMessage(err, "Choose a JPG, PNG or WebP image under 10 MB.")); }
    finally { setBusy(false); }
  }
  async function save() {
    setBusy(true); setError("");
    try {
      await api.post("/quick-options/share/artwork", { thumbnail: preview });
      setPreview(""); onSaved();
      push({ type: "success", title: "Share artwork updated" });
    } catch (err) { setError(userMessage(err)); }
    finally { setBusy(false); }
  }
  return <div className="mt-4 grid gap-2">
    <label className="grid gap-2 text-sm">Share card image
      <input type="file" accept="image/jpeg,image/png,image/webp" disabled={disabled || busy} onChange={select}
        className="w-full rounded-xl border border-default-200 p-2 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-default-100 file:px-3 file:py-2" />
    </label>
    {preview ? <>
      <img src={"data:image/jpeg;base64," + preview} alt="Share artwork preview" className="h-32 w-full rounded-xl bg-content2 object-contain" />
      <Button size="sm" color="primary" isDisabled={busy || disabled} onPress={save}>Save artwork</Button>
    </> : <p className="text-xs text-default-500">{custom ? "Custom artwork selected." : "Using the default headphone illustration."}</p>}
    {error && <p role="alert" className="text-sm text-danger">{error}</p>}
  </div>;
}
