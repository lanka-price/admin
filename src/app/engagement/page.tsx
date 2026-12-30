"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Bell, ImagePlus, Megaphone, RefreshCw, Save, Send, CheckCircle2, AlertTriangle } from "lucide-react";
import PageHeader from "@/components/layout/PageHeader";

type BannerForm = {
  enabled: boolean;
  title: string;
  body: string;
  imageUrl: string;
  ctaLabel: string;
  ctaUrl: string;
  dismissible: boolean;
};

type PopupForm = {
  enabled: boolean;
  id: string;
  title: string;
  body: string;
  imageUrl: string;
  ctaLabel: string;
  ctaUrl: string;
  frequency: "always" | "once_per_id" | "once_per_day";
};

const emptyBanner: BannerForm = {
  enabled: false,
  title: "",
  body: "",
  imageUrl: "",
  ctaLabel: "",
  ctaUrl: "",
  dismissible: true,
};

const emptyPopup: PopupForm = {
  enabled: false,
  id: "welcome",
  title: "",
  body: "",
  imageUrl: "",
  ctaLabel: "",
  ctaUrl: "",
  frequency: "once_per_id",
};

export default function EngagementPage() {
  const [banner, setBanner] = useState<BannerForm>(emptyBanner);
  const [popup, setPopup] = useState<PopupForm>(emptyPopup);
  const [pushTitle, setPushTitle] = useState("");
  const [pushBody, setPushBody] = useState("");
  const [pushImage, setPushImage] = useState("");
  const [tokenCount, setTokenCount] = useState<number | null>(null);
  const [status, setStatus] = useState<{ text: string; good: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setBusy(true);
    setStatus(null);
    try {
      const [rc, push] = await Promise.all([
        fetch("/api/engagement/remote-config", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/engagement/push", { cache: "no-store" }).then((r) => r.json()),
      ]);
      if (rc.success && rc.parameters) {
        setBanner({ ...emptyBanner, ...(rc.parameters.home_banner || {}) });
        setPopup({ ...emptyPopup, ...(rc.parameters.home_popup || {}) });
      } else if (!rc.success) {
        setStatus({ text: `Remote Config: ${rc.error}`, good: false });
      }
      if (push.success) setTokenCount(push.tokenCount);
      else if (!status) setStatus({ text: `Push tokens: ${push.error}`, good: false });
    } catch (e) {
      setStatus({ text: e instanceof Error ? e.message : "Failed to load engagement settings", good: false });
    } finally {
      setBusy(false);
    }
  }, [status]);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const upload = async (target: "banner" | "popup" | "push", file: File) => {
    setBusy(true);
    setStatus(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/engagement/upload", { method: "POST", body: form });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || "Upload failed");
      if (target === "banner") setBanner((b) => ({ ...b, imageUrl: json.publicUrl }));
      if (target === "popup") setPopup((p) => ({ ...p, imageUrl: json.publicUrl }));
      if (target === "push") setPushImage(json.publicUrl);
      setStatus({ text: "Image uploaded.", good: true });
    } catch (e) {
      setStatus({ text: e instanceof Error ? e.message : "Upload failed", good: false });
    } finally {
      setBusy(false);
    }
  };

  const saveRemoteConfig = async () => {
    setBusy(true);
    setStatus(null);
    try {
      const res = await fetch("/api/engagement/remote-config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ home_banner: banner, home_popup: popup }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || "Publish failed");
      setStatus({ text: `Published to Remote Config (version ${json.version?.versionNumber ?? "ok"}).`, good: true });
    } catch (e) {
      setStatus({ text: e instanceof Error ? e.message : "Publish failed", good: false });
    } finally {
      setBusy(false);
    }
  };

  const sendPush = async () => {
    setBusy(true);
    setStatus(null);
    try {
      const res = await fetch("/api/engagement/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: pushTitle,
          body: pushBody,
          imageUrl: pushImage || undefined,
        }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || "Send failed");
      setStatus({ text: `Push sent to ${json.successCount}/${json.tokenCount} devices (${json.failureCount} failed).`, good: true });
    } catch (e) {
      setStatus({ text: e instanceof Error ? e.message : "Send failed", good: false });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader icon={Megaphone} title="Mobile engagement" subtitle="Push notifications, home banner, and popup drawer for the mobile app.">
        <button onClick={load} disabled={busy} className="btn-secondary">
          <RefreshCw size={15} className={busy ? "animate-spin" : undefined} /> Refresh
        </button>
      </PageHeader>

      {status ? (
        <div className={`toast ${status.good ? "toast-good" : "toast-error"}`} role="status">
          {status.good ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />} {status.text}
        </div>
      ) : null}

      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] gap-4 items-start">
        <section className="dashboard-panel amz-card space-y-3">
          <div className="panel-header !p-0">
            <div><h2 className="flex items-center gap-1.5"><Bell size={15} /> Push notification</h2><p>Sent through Firebase Cloud Messaging</p></div>
            <span className="badge badge-neutral">{tokenCount == null ? "—" : `${tokenCount} devices`}</span>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="push-title">Title</label>
            <input id="push-title" className="amz-input" placeholder="Title" value={pushTitle} onChange={(e) => setPushTitle(e.target.value)} />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="push-body">Body</label>
            <textarea id="push-body" className="amz-input min-h-[80px]" placeholder="Body" value={pushBody} onChange={(e) => setPushBody(e.target.value)} />
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            <label className="btn-secondary cursor-pointer">
              <ImagePlus size={15} /> Image
              <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && upload("push", e.target.files[0])} />
            </label>
            {pushImage ? <span className="text-xs text-[var(--muted)] truncate max-w-[220px]">{pushImage}</span> : null}
            <button onClick={sendPush} disabled={busy || !pushTitle || !pushBody} className="btn-primary ml-auto">
              <Send size={15} /> Send to devices
            </button>
          </div>
        </section>

        <section className="dashboard-panel amz-card space-y-3">
          <div className="panel-header !p-0">
            <div><h2>Publish</h2><p>Banner and popup go live together</p></div>
          </div>
          <p className="text-xs text-[var(--muted)] leading-relaxed">
            Publishing writes both the home banner and the popup drawer to Firebase Remote Config at once. Images upload to app storage as you attach them.
          </p>
          <button onClick={saveRemoteConfig} disabled={busy} className="btn-cta w-full">
            <Save size={15} /> Publish banner &amp; popup
          </button>
        </section>
      </div>

      <div className="grid md:grid-cols-2 gap-4 items-start">
        <section className="dashboard-panel amz-card space-y-3">
          <div className="panel-header !p-0">
            <div><h2>Home banner</h2><p>Shown at the top of the app home screen</p></div>
            <label className="switch"><input type="checkbox" checked={banner.enabled} onChange={(e) => setBanner({ ...banner, enabled: e.target.checked })} /><i aria-hidden="true" /> <span className="sr-only">Enabled</span></label>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="banner-title">Title</label>
            <input id="banner-title" className="amz-input" placeholder="Title" value={banner.title} onChange={(e) => setBanner({ ...banner, title: e.target.value })} />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="banner-body">Body</label>
            <textarea id="banner-body" className="amz-input min-h-[70px]" placeholder="Body" value={banner.body} onChange={(e) => setBanner({ ...banner, body: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="field">
              <label className="field-label" htmlFor="banner-cta-label">Button label</label>
              <input id="banner-cta-label" className="amz-input" placeholder="CTA label" value={banner.ctaLabel} onChange={(e) => setBanner({ ...banner, ctaLabel: e.target.value })} />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="banner-cta-url">Button URL</label>
              <input id="banner-cta-url" className="amz-input" placeholder="CTA URL" value={banner.ctaUrl} onChange={(e) => setBanner({ ...banner, ctaUrl: e.target.value })} />
            </div>
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            <label className="btn-secondary cursor-pointer">
              <ImagePlus size={15} /> Upload image
              <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && upload("banner", e.target.files[0])} />
            </label>
            {banner.imageUrl ? <span className="text-xs text-[var(--muted)] truncate max-w-[220px]">{banner.imageUrl}</span> : null}
          </div>
        </section>

        <section className="dashboard-panel amz-card space-y-3">
          <div className="panel-header !p-0">
            <div><h2>Popup drawer</h2><p>Appears when the app is opened</p></div>
            <label className="switch"><input type="checkbox" checked={popup.enabled} onChange={(e) => setPopup({ ...popup, enabled: e.target.checked })} /><i aria-hidden="true" /> <span className="sr-only">Enabled</span></label>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="popup-id">Stable id (used for &ldquo;once per id&rdquo;)</label>
            <input id="popup-id" className="amz-input" placeholder="welcome" value={popup.id} onChange={(e) => setPopup({ ...popup, id: e.target.value })} />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="popup-title">Title</label>
            <input id="popup-title" className="amz-input" placeholder="Title" value={popup.title} onChange={(e) => setPopup({ ...popup, title: e.target.value })} />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="popup-body">Body</label>
            <textarea id="popup-body" className="amz-input min-h-[70px]" placeholder="Body" value={popup.body} onChange={(e) => setPopup({ ...popup, body: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="field">
              <label className="field-label" htmlFor="popup-frequency">Show frequency</label>
              <select id="popup-frequency" className="amz-select" value={popup.frequency} onChange={(e) => setPopup({ ...popup, frequency: e.target.value as PopupForm["frequency"] })}>
                <option value="once_per_id">Once per id</option>
                <option value="once_per_day">Once per day</option>
                <option value="always">Always</option>
              </select>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="popup-cta-label">Button label</label>
              <input id="popup-cta-label" className="amz-input" placeholder="CTA label" value={popup.ctaLabel} onChange={(e) => setPopup({ ...popup, ctaLabel: e.target.value })} />
            </div>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="popup-cta-url">Button URL</label>
            <input id="popup-cta-url" className="amz-input" placeholder="CTA URL" value={popup.ctaUrl} onChange={(e) => setPopup({ ...popup, ctaUrl: e.target.value })} />
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            <label className="btn-secondary cursor-pointer">
              <ImagePlus size={15} /> Upload image
              <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && upload("popup", e.target.files[0])} />
            </label>
            {popup.imageUrl ? <span className="text-xs text-[var(--muted)] truncate max-w-[220px]">{popup.imageUrl}</span> : null}
          </div>
        </section>
      </div>
    </div>
  );
}
