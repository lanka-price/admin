import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { randomUUID } from "node:crypto";

export const runtime = "nodejs";

/** POST multipart form field `file` → public Supabase Storage URL in bucket `engagement`. */
export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ success: false, error: "file is required" }, { status: 400 });
    }

    const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
    const path = `promos/${new Date().toISOString().slice(0, 10)}/${randomUUID()}.${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    const sb = getSupabaseAdmin();
    const { error } = await sb.storage.from("engagement").upload(path, buffer, {
      contentType: file.type || "image/jpeg",
      upsert: false,
    });
    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
    const { data } = sb.storage.from("engagement").getPublicUrl(path);
    return NextResponse.json({ success: true, path, publicUrl: data.publicUrl });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
