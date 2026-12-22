import { useCallback, useEffect, useRef, useState } from "react";
import ImageDropzone from "./components/ImageDropzone.jsx";
import ResultBox from "./components/Resultbox.jsx";
import { fileToResizedBase64 } from "./lib/image.js";
import { extractTextFromImage } from "./lib/api.js";

export default function App() {
  const [status, setStatus] = useState("idle"); // idle | working | done | error
  const [preview, setPreview] = useState("");
  const [text, setText] = useState("");
  const [found, setFound] = useState(true);
  const [error, setError] = useState("");
  const imgRef = useRef(null); // the resized image, kept so "Try again" doesn't need a re-upload

  const run = useCallback(async (img) => {
    setError("");
    setStatus("working");
    try {
      const result = await extractTextFromImage(img);
      setText(result.text);
      setFound(result.found);
      setStatus("done");
    } catch (e) {
      setError(e.message || "Something went wrong.");
      setStatus("error");
    }
  }, []);

  const handleFile = useCallback(
    async (file) => {
      setError("");
      setText("");
      setStatus("working");
      try {
        const img = await fileToResizedBase64(file);
        imgRef.current = img;
        setPreview(img.previewUrl);
        await run(img);
      } catch (e) {
        setError(e.message || "Something went wrong.");
        setStatus("error");
      }
    },
    [run]
  );

  // Allow pasting an image straight from the clipboard (e.g. a screenshot).
  useEffect(() => {
    const onPaste = (e) => {
      const file = [...(e.clipboardData?.files || [])].find((f) => f.type.startsWith("image/"));
      if (file && status !== "working") handleFile(file);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [handleFile, status]);

  function reset() {
    imgRef.current = null;
    setPreview("");
    setText("");
    setError("");
    setStatus("idle");
  }

  return (
    <div className="app">
      <header className="hero">
        <h1>Photo to Text</h1>
        <p>Upload a photo of a page, sign, screenshot or handwritten note. Get the text back, ready to copy.</p>
      </header>

      {!preview ? (
        <>
          <ImageDropzone onFile={handleFile} error={error} />
          {status === "working" && (
            <div className="loading" role="status">
              <div className="spinner" />
              <p>Preparing your image…</p>
            </div>
          )}
        </>
      ) : (
        <div className="workspace">
          <div className="panel">
            <img className="preview" src={preview} alt="Your uploaded photo" />
            <button className="btn small" onClick={reset} disabled={status === "working"}>
              Upload another photo
            </button>
          </div>

          <div className="panel">
            {status === "working" && (
              <div className="loading" role="status">
                <div className="spinner" />
                <p>Reading the text with AI…</p>
              </div>
            )}

            {status === "error" && (
              <>
                <p className="error" role="alert">{error}</p>
                <button className="btn primary" onClick={() => run(imgRef.current)}>
                  Try again
                </button>
              </>
            )}

            {status === "done" && <ResultBox text={text} onChange={setText} found={found} />}
          </div>
        </div>
      )}
    </div>
  );
}