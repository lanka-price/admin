import { NextRequest, NextResponse } from "next/server";
import { remoteConfig } from "@/lib/firebaseAdmin";

export const runtime = "nodejs";

const KEYS = ["home_banner", "home_popup"] as const;

export async function GET() {
  try {
    const template = await remoteConfig().getTemplate();
    const out: Record<string, unknown> = {};
    for (const key of KEYS) {
      const param = template.parameters?.[key];
      const raw =
        param && "defaultValue" in param && param.defaultValue && "value" in param.defaultValue
          ? String((param.defaultValue as { value: string }).value)
          : "{}";
      try {
        out[key] = JSON.parse(raw);
      } catch {
        out[key] = raw;
      }
    }
    return NextResponse.json({
      success: true,
      etag: template.etag,
      version: template.version,
      parameters: out,
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}

/** PUT { home_banner?, home_popup? } — publish Remote Config parameters. */
export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const template = await remoteConfig().getTemplate();
    template.parameters = template.parameters ?? {};

    for (const key of KEYS) {
      if (body[key] === undefined) continue;
      const value = typeof body[key] === "string" ? body[key] : JSON.stringify(body[key]);
      template.parameters[key] = {
        defaultValue: { value },
        description: key === "home_banner" ? "Home banner JSON" : "Home popup drawer JSON",
      };
    }

    const published = await remoteConfig().publishTemplate(template);
    return NextResponse.json({
      success: true,
      etag: published.etag,
      version: published.version,
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
