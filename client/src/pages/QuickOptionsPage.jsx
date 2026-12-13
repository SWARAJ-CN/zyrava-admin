import { useState } from "react";
import { Button, Switch } from "@heroui/react";
import { ImagePlus, Star } from "lucide-react";
import { PageHeader } from "../components/PageHeader";
import { PaginationBar } from "../components/PaginationBar";
import { TestPushButton } from "../components/TestPushButton";
import { AppearanceControls } from "../components/AppearanceControls";
import { ShareArtworkEditor } from "../components/ShareArtworkEditor";
import { PublishAdModal } from "../components/PublishAdModal";
import { useToast } from "../components/ToastProvider";
import { api, userMessage } from "../lib/api";
import { useApi } from "../lib/useApi";

const panel = "min-w-0 rounded-2xl border border-default-200 bg-content1 p-5";
function Report({ title, query, page, setPage, empty, children }) {
  return <section className={panel}>
    <h2 className="mb-3 font-display text-lg font-semibold">{title}</h2>
    {query.error ? <div role="alert">{query.error} <Button size="sm" onPress={query.refresh}>Retry</Button></div>
      : query.data ? <>
        {query.data.rows.length ? <ul className="divide-y divide-default-200">{query.data.rows.map(children)}</ul> : <p className="text-sm text-default-500">{empty}</p>}
        <PaginationBar page={page} {...query.data} onChange={setPage} />
      </> : <p role="status">Loading…</p>}
  </section>;
}

export function QuickOptionsPage() {
  const options = useApi("/quick-options");
  const [feedbackPage, setFeedbackPage] = useState(1);
  const [adPage, setAdPage] = useState(1);
  const feedback = useApi("/quick-options/feedback", { params: { page: feedbackPage } });
  const ads = useApi("/quick-options/ads", { params: { page: adPage } });
  const [adForm, setAdForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const { push } = useToast();
  const current = options.data?.ad;
  const disabled = saving || options.loading || !!options.error || !options.data;

  async function toggle(path, enabled) {
    if (disabled) return;
    setSaving(true);
    try { await api.post("/quick-options/" + path, { enabled }); }
    catch (err) { push({ type: "error", title: "Could not update setting", description: userMessage(err) }); }
    finally { options.refresh(); setSaving(false); }
  }
  function adSaved() {
    setAdForm(null);
    options.refresh();
    if (!adForm.ad) { setAdPage(1); ads.refresh(); }
    push({ type: "success", title: adForm.ad ? "Ad button updated" : "Ad published" });
  }

  return <div className="space-y-5">
    <PageHeader title="Quick Options" />
    {options.error && <div role="alert">{options.error} <Button size="sm" onPress={options.refresh}>Retry</Button></div>}
    <div className="grid gap-4 lg:grid-cols-2">
      <section className={panel}>
        <h2 className="mb-4 font-display text-lg font-semibold">Listener feedback</h2>
        <Switch color="secondary" isSelected={!!options.data?.feedbackEnabled} isDisabled={disabled} onValueChange={value => toggle("prompt", value)}>Enable feedback modal</Switch>
        <p className="mt-3 text-sm text-default-500">Turning this on starts a feedback round. Each signed-in listener can respond once.</p>
      </section>
      <section className={panel}>
        <h2 className="mb-4 font-display text-lg font-semibold">Share with your friends</h2>
        <Switch color="secondary" isSelected={!!options.data?.shareEnabled} isDisabled={disabled}
          onValueChange={value => toggle("share", value)}>Enable share modal</Switch>
        <ShareArtworkEditor disabled={disabled} custom={!!options.data?.shareArtworkVersion} onSaved={options.refresh} />
      </section>
      <section className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-semibold">Home feed ad</h2>
          <Button size="sm" color="primary" startContent={<ImagePlus size={16} />} onPress={() => setAdForm({ ad: null })}>Publish ad</Button>
        </div>
        {current ? <>
          <p className="my-3 break-words text-sm">{current.message}</p>
          <div className="mb-3 flex flex-wrap items-center gap-3">
            {current.button && <a className="break-all text-sm text-primary underline" href={current.button.url} target="_blank" rel="noopener noreferrer">{current.button.label}</a>}
            <Button size="sm" variant="flat" isDisabled={disabled} onPress={() => setAdForm({ ad: current })}>{current.button ? "Edit button" : "Add button"}</Button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Switch color="secondary" isSelected={current.enabled} isDisabled={disabled} onValueChange={value => toggle("ads/" + current.id, value)}>Show ad on home</Switch>
            <span className="text-sm tabular-nums">{current.views.toLocaleString()} views</span>
          </div>
        </> : <p className="mt-3 text-sm text-default-500">{options.loading ? "Loading…" : "No ad published."}</p>}
      </section>
    </div>
    <section className={panel}><h2 className="mb-3 font-display text-lg font-semibold">App controls</h2>
      <div className="flex flex-wrap items-center gap-6"><TestPushButton /><AppearanceControls /></div>
    </section>
    <Report title="Feedback responses" query={feedback} page={feedbackPage} setPage={setFeedbackPage} empty="No feedback yet.">
      {row => <li key={row._id} className="py-3"><div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0"><p className="break-words font-medium">{row.user?.name || "Unnamed listener"}</p>
          <p className="break-all text-sm text-default-500">{row.user?.email || "No email on account"}</p></div>
        <span className="inline-flex items-center gap-1 text-sm"><Star size={15} className="fill-amber-400 text-amber-400" />{row.rating} / 5</span>
      </div>{row.message && <p className="mt-2 whitespace-pre-line break-words text-sm">{row.message}</p>}
        <time className="mt-1 block text-xs text-default-500">{new Date(row.createdAt).toLocaleString()}</time></li>}
    </Report>
    <Report title="Ad views" query={ads} page={adPage} setPage={setAdPage} empty="No published ads yet.">
      {row => <li key={row.id} className="flex items-center justify-between gap-4 py-3">
        <div className="min-w-0"><p className="break-words text-sm">{row.message}</p><time className="text-xs text-default-500">{new Date(row.createdAt).toLocaleString()}</time></div>
        <span className="shrink-0 text-sm tabular-nums">{row.views.toLocaleString()} views</span>
      </li>}
    </Report>
    {adForm && <PublishAdModal ad={adForm.ad} onClose={() => setAdForm(null)} onSaved={adSaved} />}
  </div>;
}
