import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Cache-Control": "no-store",
};

const DEFAULT_STUN = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
];

const DEFAULT_TTL_SECONDS = 600;

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

function hasTurnEntry(servers: unknown[]): boolean {
  return servers.some((entry) => {
    const raw = (entry as { urls?: string | string[] })?.urls;
    const list = Array.isArray(raw) ? raw : typeof raw === "string" ? [raw] : [];
    return list.some((u) => /^turns?:/i.test(String(u)));
  });
}

function toBase64(bytes: ArrayBuffer): string {
  const arr = new Uint8Array(bytes);
  let bin = "";
  for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
  return btoa(bin);
}

async function generateCoturnIceServers(urlsCsv: string, secret: string, userId: string) {
  const urls = urlsCsv.split(",").map((s) => s.trim()).filter(Boolean);
  if (!urls.length) return [];
  const expiry = Math.floor(Date.now() / 1000) + DEFAULT_TTL_SECONDS;
  const username = `${expiry}:${userId}`;
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(username));
  const credential = toBase64(sig);
  return [{ urls, username, credential }];
}

async function fetchCloudflareTurn(keyId: string, apiToken: string) {
  const resp = await fetch(
    `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(keyId)}/credentials/generate-ice-servers`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ttl: DEFAULT_TTL_SECONDS }),
    },
  );
  if (!resp.ok) throw new Error(`Cloudflare TURN error (${resp.status})`);
  const data = await resp.json();
  return Array.isArray(data?.iceServers) ? data.iceServers : [];
}

async function fetchMeteredTurn(domain: string, secretKey: string) {
  const cleanDomain = domain.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
  const resp = await fetch(
    `https://${cleanDomain}/api/v1/turn/credentials?apiKey=${encodeURIComponent(secretKey)}`,
  );
  if (!resp.ok) throw new Error(`Metered TURN error (${resp.status})`);
  const data = await resp.json();
  return Array.isArray(data) ? data : [];
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }
  if (req.method !== "GET" && req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    return json({ error: "Missing bearer token" }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
  let userId = "anon";
  if (supabaseUrl && supabaseAnonKey) {
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data, error } = await supabase.auth.getUser();
    if (error || !data?.user) {
      return json({ error: "Unauthorized" }, 401);
    }
    userId = data.user.id;
  }

  try {
    let provider = "stun-only";
    let servers: unknown[] = [];

    const cfKeyId = Deno.env.get("TURN_KEY_ID")?.trim();
    const cfToken = Deno.env.get("TURN_API_TOKEN")?.trim();
    const meteredDomain = Deno.env.get("METERED_DOMAIN")?.trim();
    const meteredKey = Deno.env.get("METERED_SECRET_KEY")?.trim();
    const coturnUrls = Deno.env.get("TURN_URLS")?.trim();
    const coturnSecret = Deno.env.get("TURN_SHARED_SECRET")?.trim();
    const staticJson = Deno.env.get("ICE_SERVERS_JSON")?.trim();

    if (cfKeyId && cfToken) {
      provider = "cloudflare";
      servers = await fetchCloudflareTurn(cfKeyId, cfToken);
    } else if (meteredDomain && meteredKey) {
      provider = "metered";
      servers = await fetchMeteredTurn(meteredDomain, meteredKey);
    } else if (coturnUrls && coturnSecret) {
      provider = "coturn";
      servers = await generateCoturnIceServers(coturnUrls, coturnSecret, userId);
    } else if (staticJson) {
      provider = "configured";
      const parsed = JSON.parse(staticJson);
      if (Array.isArray(parsed)) servers = parsed;
    }

    const iceServers = [...DEFAULT_STUN, ...servers];
    return json({
      iceServers,
      hasTurn: hasTurnEntry(iceServers),
      provider,
      ttlSeconds: DEFAULT_TTL_SECONDS,
    });
  } catch (err) {
    return json({
      iceServers: DEFAULT_STUN,
      hasTurn: false,
      provider: "stun-fallback",
      ttlSeconds: 120,
      warning: err instanceof Error ? err.message : "TURN lookup failed",
    });
  }
});
