import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabaseAdmin";
import { APP_PACKAGE, messaging } from "@/lib/firebaseAdmin";

export const runtime = "nodejs";

function tokenStoreError() {
  return NextResponse.json(
    { success: false, error: "Push registration storage is unavailable. Check the Supabase engagement migration." },
    { status: 503 }
  );
}

/** POST { title, body, imageUrl?, data?, platform? } — send FCM to registered tokens. */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const title = String(body.title ?? "").trim();
    const messageBody = String(body.body ?? "").trim();
    if (!title || !messageBody) {
      return NextResponse.json({ success: false, error: "title and body are required" }, { status: 400 });
    }

    const sb = getSupabaseAdmin();
    let query = sb.from("push_tokens").select("token, platform").eq("app_id", APP_PACKAGE);
    if (body.platform === "ios" || body.platform === "android" || body.platform === "web") {
      query = query.eq("platform", body.platform);
    }
    const { data: rows, error } = await query.limit(500);
    if (error) {
      return tokenStoreError();
    }
    const tokens = (rows ?? []).map((r) => r.token as string).filter(Boolean);
    if (!tokens.length) {
      return NextResponse.json({ success: false, error: "No device tokens registered yet" }, { status: 404 });
    }

    const imageUrl = body.imageUrl ? String(body.imageUrl) : undefined;
    const data =
      body.data && typeof body.data === "object"
        ? Object.fromEntries(Object.entries(body.data).map(([k, v]) => [k, String(v)]))
        : undefined;

    const result = await messaging().sendEachForMulticast({
      tokens,
      notification: {
        title,
        body: messageBody,
        ...(imageUrl ? { imageUrl } : {}),
      },
      data,
      android: {
        priority: "high",
        notification: {
          channelId: "default",
          ...(imageUrl ? { imageUrl } : {}),
        },
      },
      apns: {
        payload: { aps: { sound: "default" } },
      },
    });

    return NextResponse.json({
      success: true,
      successCount: result.successCount,
      failureCount: result.failureCount,
      tokenCount: tokens.length,
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const sb = getSupabaseAdmin();
    const { count, error } = await sb
      .from("push_tokens")
      .select("id", { count: "exact", head: true })
      .eq("app_id", APP_PACKAGE);
    if (error) return tokenStoreError();
    return NextResponse.json({ success: true, tokenCount: count ?? 0, appId: APP_PACKAGE });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
