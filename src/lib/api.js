export async function extractTextFromImage({ base64, mimeType }) {
    const res = await fetch("/api/extract", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image: base64, mimeType }),
    });
  
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new Error(data?.error || `Request failed (status ${res.status}). Check the server terminal.`);
    }
    return data; // { text, found }
  }