import "dotenv/config";
import express from "express";
import cors from "cors";

const app = express();
app.use(cors());
app.use(express.json({ limit: "15mb" })); // images arrive as base64 text

const PORT = process.env.PORT || 8787;
const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const NO_TEXT = "NO_TEXT_FOUND";

const PROMPT = `Extract all the text visible in this image.
Rules:
- Return ONLY the extracted text. No introduction, no explanation, no markdown code fences.
- Keep the original reading order and line breaks. Separate paragraphs with a blank line.
- Keep the original language and spelling exactly. Do not translate or correct anything.
- For tables, put each row on its own line with cells separated by a tab.
- If a word is unreadable, write [unclear] in its place.
- If the image contains no readable text, reply with exactly: ${NO_TEXT}`;

const RETRY_STATUS = new Set([429, 500, 502, 503, 504]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Tries the main model (retrying on temporary errors), then the fallback model.
async function callGemini(body, apiKey) {
  const models = [MODEL, process.env.GEMINI_FALLBACK_MODEL].filter(Boolean);
  let lastResponse = null;
  let lastError = null;

  for (const model of models) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const r = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(90000),
        });
        if (r.ok) return r;
        lastResponse = r;
        lastError = null;
        console.warn(`${model} returned ${r.status} (attempt ${attempt})`);
        if (r.status === 404) break; // model not available, so go to the next model
        if (!RETRY_STATUS.has(r.status)) return r; // 400/401/403: retrying won't help
      } catch (err) {
        lastError = err;
        console.warn(`${model} request failed (attempt ${attempt}):`, err.cause?.code || err.message);
      }
      await sleep(1500 * attempt);
    }
  }

  if (lastResponse) return lastResponse;
  throw lastError;
}

app.post("/api/extract", async (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "GEMINI_API_KEY is not set on the server." });
  }

  const { image, mimeType } = req.body || {};
  if (typeof image !== "string" || image.length < 100) {
    return res.status(400).json({ error: "No image received." });
  }
  if (!ALLOWED_TYPES.has(mimeType)) {
    return res.status(400).json({ error: "Unsupported image type. Use JPG, PNG or WEBP." });
  }

  try {
    const r = await callGemini(
      {
        contents: [
          {
            role: "user",
            parts: [{ text: PROMPT }, { inline_data: { mime_type: mimeType, data: image } }],
          },
        ],
        generationConfig: { temperature: 0 }, // 0 = most literal, best for OCR
      },
      apiKey
    );

    if (!r.ok) {
      const detail = await r.text();
      console.error("Gemini error:", r.status, detail);
      const friendly =
        r.status === 503
          ? "Gemini is very busy right now. Please try again in a minute."
          : r.status === 429
          ? "Rate limit reached. Please wait a moment and try again."
          : `AI request failed (${r.status}).`;
      return res.status(502).json({ error: friendly });
    }

    const data = await r.json();
    if (data.promptFeedback?.blockReason) {
      return res.status(422).json({ error: "This image couldn't be processed by the AI." });
    }

    const raw = (data.candidates?.[0]?.content?.parts || [])
      .map((p) => p.text || "")
      .join("")
      .trim();

    if (!raw || raw === NO_TEXT) return res.json({ text: "", found: false });
    res.json({ text: raw, found: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Couldn't reach the AI service. Check your internet and try again." });
  }
});

app.listen(PORT, () => console.log(`API listening on http://localhost:${PORT}`));