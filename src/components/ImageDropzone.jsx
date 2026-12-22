import { useCallback } from "react";
import { useDropzone } from "react-dropzone";

export default function ImageDropzone({ onFile, error }) {
  const onDrop = useCallback(
    (accepted) => {
      if (accepted[0]) onFile(accepted[0]);
    },
    [onFile]
  );

  const { getRootProps, getInputProps, isDragActive, fileRejections } = useDropzone({
    onDrop,
    multiple: false,
    maxSize: 20 * 1024 * 1024,
    accept: { "image/jpeg": [".jpg", ".jpeg"], "image/png": [".png"], "image/webp": [".webp"] },
  });

  const rejection = fileRejections[0]?.errors[0]?.message;

  return (
    <div>
      <div {...getRootProps({ className: `dropzone ${isDragActive ? "active" : ""}` })}>
        <input {...getInputProps()} />
        <div className="dz-icon" aria-hidden="true">{isDragActive ? "⬇" : "🖼️"}</div>
        <p className="dz-title">{isDragActive ? "Drop the photo here" : "Drag & drop a photo"}</p>
        <p className="dz-sub">click to browse, or press Ctrl+V to paste · JPG, PNG, WEBP · up to 20 MB</p>
      </div>
      {(error || rejection) && <p className="error" role="alert">{error || rejection}</p>}
    </div>
  );
}