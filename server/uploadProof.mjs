import http from "node:http";
import { createClient } from "@supabase/supabase-js";
import { readFileSync } from "node:fs";

const PORT = Number(process.env.PORT || 5174);

const loadEnv = () => {
  try {
    const raw = readFileSync(new URL("../.env", import.meta.url), "utf8");
    raw.split(/\r?\n/).forEach((line) => {
      if (!line || line.startsWith("#")) return;
      const idx = line.indexOf("=");
      if (idx < 0) return;
      const key = line.slice(0, idx).trim();
      const value = line.slice(idx + 1).trim();
      if (!process.env[key]) {
        process.env[key] = value;
      }
    });
  } catch {
    // Ignore missing .env in production environments.
  }
};

loadEnv();

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const serviceRoleKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY for upload server.");
}

const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
    detectSessionInUrl: false,
  },
});

const sendJson = (res, status, payload) => {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Content-Length": Buffer.byteLength(body),
  });
  res.end(body);
};

const parseDataUrl = (dataUrl) => {
  const match = dataUrl.match(/^data:(.*?);base64,(.*)$/);
  if (!match) return null;
  return { mime: match[1], data: Buffer.from(match[2], "base64") };
};

const server = http.createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "http://localhost:5173");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method === "POST" && req.url === "/api/analyze-car") {
    let rawBody = "";
    req.setEncoding("utf8");
    req.on("data", (chunk) => { rawBody += chunk; });
    req.on("end", async () => {
      try {
        const { imageBase64, mediaType } = JSON.parse(rawBody || "{}");
        const apiKey = process.env.ANTHROPIC_API_KEY;
        if (!apiKey) {
          sendJson(res, 500, { error: "ANTHROPIC_API_KEY is not set in .env" });
          return;
        }

        const anthropicRes = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: {
            "x-api-key": apiKey,
            "anthropic-version": "2023-06-01",
            "content-type": "application/json",
          },
          body: JSON.stringify({
            model: "claude-haiku-4-5-20251001",
            max_tokens: 64,
            messages: [{
              role: "user",
              content: [
                { type: "image", source: { type: "base64", media_type: mediaType, data: imageBase64 } },
                { type: "text", text: 'Analyze this car image and classify how dirty it is. Choose exactly one: "Clean" (minimal dust), "Moderate" (noticeable dirt/grime), or "Very Dirty" (heavy mud/stains). Respond with ONLY valid JSON: {"dirtLevel":"Clean"} or {"dirtLevel":"Moderate"} or {"dirtLevel":"Very Dirty"}' },
              ],
            }],
          }),
        });

        if (!anthropicRes.ok) {
          const errText = await anthropicRes.text();
          sendJson(res, 500, { error: `Anthropic error: ${errText}` });
          return;
        }

        const aiData = await anthropicRes.json();
        const rawText = (aiData.content?.[0]?.text ?? "").trim();

        let dirtLevel = "Moderate";
        try {
          const parsed = JSON.parse(rawText);
          if (["Clean", "Moderate", "Very Dirty"].includes(parsed.dirtLevel)) {
            dirtLevel = parsed.dirtLevel;
          }
        } catch {
          if (rawText.includes("Very Dirty")) dirtLevel = "Very Dirty";
          else if (rawText.includes("Clean")) dirtLevel = "Clean";
        }

        sendJson(res, 200, { dirtLevel });
      } catch (err) {
        sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) });
      }
    });
    return;
  }

  if (req.method !== "POST" || req.url !== "/api/upload-proof") {
    sendJson(res, 404, { error: "Not found" });
    return;
  }

  let rawBody = "";
  req.setEncoding("utf8");
  req.on("data", (chunk) => {
    rawBody += chunk;
  });
  req.on("end", async () => {
    try {
      const payload = JSON.parse(rawBody || "{}");
      const {
        dataUrl,
        bookingId,
        bucket = "completion-proofs",
        folder = "proofs",
      } = payload;
      if (!dataUrl) {
        sendJson(res, 400, { error: "Missing dataUrl" });
        return;
      }
      if (!bookingId) {
        sendJson(res, 400, { error: "Missing bookingId" });
        return;
      }
      const parsed = parseDataUrl(dataUrl);
      if (!parsed) {
        sendJson(res, 400, { error: "Invalid dataUrl" });
        return;
      }
      const extension = parsed.mime?.split("/").pop() || "jpg";
      const filePath = `${folder}/${crypto.randomUUID()}.${extension}`;
      const { error } = await supabaseAdmin.storage
        .from(bucket)
        .upload(filePath, parsed.data, { contentType: parsed.mime || "image/jpeg" });
      if (error) {
        sendJson(res, 500, { error: error.message || "Upload failed" });
        return;
      }
      const { data } = supabaseAdmin.storage.from(bucket).getPublicUrl(filePath);
      const { error: updateError } = await supabaseAdmin
        .from("bookings")
        .update({ proof_of_completion_url: data.publicUrl, status: "Completion Pending" })
        .eq("id", bookingId);
      if (updateError) {
        sendJson(res, 500, { error: updateError.message || "Booking update failed" });
        return;
      }
      sendJson(res, 200, { publicUrl: data.publicUrl });
    } catch (error) {
      sendJson(res, 500, { error: error instanceof Error ? error.message : "Upload failed" });
    }
  });
});

server.listen(PORT, () => {
  console.log(`Upload server listening on http://localhost:${PORT}`);
});
