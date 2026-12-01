import { ExternalLink, MapPin } from "lucide-react";

const unavailable = {
  "non-public": "This session recorded a private or reserved IP. A public location is unavailable.",
  missing: "No IP address was recorded for this session.",
  invalid: "The recorded IP address could not be read.",
};

export function SessionLocationMap({ location }) {
  const { lat, lon } = location.coordinates ?? {};
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return <p className="flex items-start gap-2 pt-3 text-xs text-default-500">
      <MapPin aria-hidden className="mt-0.5 size-4 shrink-0" />
      {unavailable[location.addressType] ?? "The IP database has no map coordinates for this session."}
    </p>;
  }
  // Frame the estimated area. A wide accuracy radius warrants a country-scale view.
  const latitude = Math.max(-85, Math.min(85, lat));
  const span = Math.max(10, location.accuracyKm || 100) / 111;
  const width = Math.min(179, 1.5 * span / Math.cos(latitude * Math.PI / 180));
  const bbox = [Math.max(-180, lon - width), Math.max(-85.05, latitude - span),
    Math.min(180, lon + width), Math.min(85.05, latitude + span)];
  const params = new URLSearchParams({ layer: "mapnik", bbox: bbox.join(",") });
  const zoom = Math.max(1, Math.min(11, Math.round(Math.log2(180 / span))));
  return <figure className="pt-3">
    <iframe title="Approximate sign-in area on OpenStreetMap" loading="lazy" referrerPolicy="no-referrer"
      className="h-44 w-full rounded-xl border border-default-200"
      src={"https://www.openstreetmap.org/export/embed.html?" + params} />
    <figcaption className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-default-500">
      <span>{location.accuracyKm ? "Approximate radius · " + location.accuracyKm.toLocaleString() + " km" : "Approximate area"}</span>
      <a href={`https://www.openstreetmap.org/#map=${zoom}/${lat}/${lon}`} target="_blank" rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-primary">OpenStreetMap <ExternalLink aria-hidden size={12} /></a>
    </figcaption>
  </figure>;
}
