"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Bell, ImagePlus, Megaphone, RefreshCw, Save, Send } from "lucide-react";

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
  const [status, setStatus] = useState<string | null>(null);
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
        setStatus(`Remote Config: ${rc.error}`);
      }
      if (push.success) setTokenCount(push.tokenCount);
      else if (!status) setStatus(`Push tokens: ${push.error}`);
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Failed to load engagement settings");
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
      setStatus("Image uploaded to Supabase Storage (engagement bucket).");
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Upload failed");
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
      setStatus(`Remote Config published (version ${json.version?.versionNumber ?? "ok"}).`);
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Publish failed");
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
      setStatus(`Push sent to ${json.successCount}/${json.tokenCount} devices (${json.failureCount} failed).`);
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Send failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="amz-card p-4 flex flex-col md:flex-row justify-between gap-3">
        <div>
          <h1 className="text-base font-bold text-amazon-primary flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-amazon-orange" />
            Mobile engagement
          </h1>
          <p className="text-xs text-amazon-secondary">
            Push via Firebase Cloud Messaging · Banner &amp; popup via Remote Config · Images in Supabase Storage.
            App id <code className="font-mono">com.lankalk.price</code> · Project <code className="font-mono">lanka-price</code>.
          </p>
        </div>
        <button onClick={load} disabled={busy} className="amz-btn-secondary inline-flex items-center gap-2">
          <RefreshCw className={`w-4 h-4 ${busy ? "animate-spin" : ""}`} /> Refresh
        </button>
      </div>

      {status ? <div className="amz-card p-3 text-sm text-amazon-primary">{status}</div> : null}

      <div className="amz-card p-4 space-y-3">
        <h2 className="font-bold text-sm flex items-center gap-2"><Bell className="w-4 h-4" /> Push notification</h2>
        <p className="text-xs text-amazon-secondary">Registered devices: {tokenCount ?? "—"}</p>
        <input className="amz-input w-full" placeholder="Title" value={pushTitle} onChange={(e) => setPushTitle(e.target.value)} />
        <textarea className="amz-input w-full min-h-[80px]" placeholder="Body" value={pushBody} onChange={(e) => setPushBody(e.target.value)} />
        <div className="flex flex-wrap gap-2 items-center">
          <label className="amz-btn-secondary inline-flex items-center gap-2 cursor-pointer">
            <ImagePlus className="w-4 h-4" /> Image
            <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && upload("push", e.target.files[0])} />
          </label>
          {pushImage ? <span className="text-xs truncate max-w-md">{pushImage}</span> : null}
          <button onClick={sendPush} disabled={busy || !pushTitle || !pushBody} className="amz-btn-primary inline-flex items-center gap-2 ml-auto">
            <Send className="w-4 h-4" /> Send to devices
          </button>
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="amz-card p-4 space-y-2">
          <h2 className="font-bold text-sm">Home banner (Remote Config)</h2>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={banner.enabled} onChange={(e) => setBanner({ ...banner, enabled: e.target.checked })} /> Enabled</label>
          <input className="amz-input w-full" placeholder="Title" value={banner.title} onChange={(e) => setBanner({ ...banner, title: e.target.value })} />
          <textarea className="amz-input w-full min-h-[70px]" placeholder="Body" value={banner.body} onChange={(e) => setBanner({ ...banner, body: e.target.value })} />
          <input className="amz-input w-full" placeholder="CTA label" value={banner.ctaLabel} onChange={(e) => setBanner({ ...banner, ctaLabel: e.target.value })} />
          <input className="amz-input w-full" placeholder="CTA URL" value={banner.ctaUrl} onChange={(e) => setBanner({ ...banner, ctaUrl: e.target.value })} />
          <label className="amz-btn-secondary inline-flex items-center gap-2 cursor-pointer w-fit">
            <ImagePlus className="w-4 h-4" /> Upload banner image
            <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && upload("banner", e.target.files[0])} />
          </label>
          {banner.imageUrl ? <p className="text-xs break-all">{banner.imageUrl}</p> : null}
        </div>

        <div className="amz-card p-4 space-y-2">
          <h2 className="font-bold text-sm">Popup drawer (Remote Config)</h2>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={popup.enabled} onChange={(e) => setPopup({ ...popup, enabled: e.target.checked })} /> Enabled</label>
          <input className="amz-input w-full" placeholder="Stable id (for once_per_id)" value={popup.id} onChange={(e) => setPopup({ ...popup, id: e.target.value })} />
          <input className="amz-input w-full" placeholder="Title" value={popup.title} onChange={(e) => setPopup({ ...popup, title: e.target.value })} />
          <textarea className="amz-input w-full min-h-[70px]" placeholder="Body" value={popup.body} onChange={(e) => setPopup({ ...popup, body: e.target.value })} />
          <select className="amz-input w-full" value={popup.frequency} onChange={(e) => setPopup({ ...popup, frequency: e.target.value as PopupForm["frequency"] })}>
            <option value="once_per_id">Once per id</option>
            <option value="once_per_day">Once per day</option>
            <option value="always">Always</option>
          </select>
          <input className="amz-input w-full" placeholder="CTA label" value={popup.ctaLabel} onChange={(e) => setPopup({ ...popup, ctaLabel: e.target.value })} />
          <input className="amz-input w-full" placeholder="CTA URL" value={popup.ctaUrl} onChange={(e) => setPopup({ ...popup, ctaUrl: e.target.value })} />
          <label className="amz-btn-secondary inline-flex items-center gap-2 cursor-pointer w-fit">
            <ImagePlus className="w-4 h-4" /> Upload popup image
            <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && upload("popup", e.target.files[0])} />
          </label>
          {popup.imageUrl ? <p className="text-xs break-all">{popup.imageUrl}</p> : null}
        </div>
      </div>

      <button onClick={saveRemoteConfig} disabled={busy} className="amz-btn-primary inline-flex items-center gap-2">
        <Save className="w-4 h-4" /> Publish banner &amp; popup to Remote Config
      </button>
    </div>
  );
}
