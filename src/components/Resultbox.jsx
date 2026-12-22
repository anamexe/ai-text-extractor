import { useState } from "react";

export default function ResultBox({ text, onChange, found }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Fallback for browsers/contexts where the Clipboard API is blocked.
      const ta = document.getElementById("result-text");
      ta.select();
      document.execCommand("copy");
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  function download() {
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "extracted-text.txt";
    a.click();
    URL.revokeObjectURL(url);
  }

  if (!found) {
    return <p className="notice">No readable text was found in this image. Try a clearer or closer photo.</p>;
  }

  const words = text.trim() ? text.trim().split(/\s+/).length : 0;

  return (
    <div className="result">
      <div className="result-bar">
        <span className="muted">{words} words · {text.length} characters</span>
        <div className="result-actions">
          <button className="btn small" onClick={download}>⬇ Download .txt</button>
          <button className="btn small primary" onClick={copy}>
            {copied ? "✓ Copied!" : "📋 Copy text"}
          </button>
        </div>
      </div>
      <textarea
        id="result-text"
        value={text}
        onChange={(e) => onChange(e.target.value)}
        spellCheck="false"
        aria-label="Extracted text (editable)"
      />
    </div>
  );
}