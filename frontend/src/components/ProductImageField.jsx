import { useEffect, useState } from "react";
import { Image as ImageIcon, Link2, Upload, X } from "lucide-react";

const ALLOWED_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Mutually exclusive image input for Vehicles & Parts:
 * - Mode "url": External image URL + live preview
 * - Mode "upload": Device file picker (JPG/JPEG/PNG/WebP, <= 5 MB) + local objectURL preview
 * Switching modes clears/disables the opposite input so both can never be active simultaneously.
 */
export function ProductImageField({
  mode,
  onModeChange,
  imageUrl,
  onImageUrlChange,
  selectedFile,
  onFileChange,
}) {
  const [filePreview, setFilePreview] = useState("");
  const [fileError, setFileError] = useState("");
  const [urlBroken, setUrlBroken] = useState(false);

  useEffect(() => {
    setUrlBroken(false);
  }, [imageUrl]);

  useEffect(() => {
    if (!selectedFile) {
      setFilePreview("");
      return;
    }
    const objUrl = URL.createObjectURL(selectedFile);
    setFilePreview(objUrl);
    return () => URL.revokeObjectURL(objUrl);
  }, [selectedFile]);

  function handleSelectMode(nextMode) {
    if (nextMode === mode) return;
    setFileError("");
    if (nextMode === "url") {
      onFileChange(null);
    } else {
      onImageUrlChange("");
    }
    onModeChange(nextMode);
  }

  function handleFileInput(e) {
    setFileError("");
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      setFileError("Unsupported format. Please select a JPG, JPEG, PNG, or WebP image.");
      e.target.value = "";
      return;
    }
    if (file.size > MAX_BYTES) {
      setFileError("File is too large. Maximum allowed image size is 5 MB.");
      e.target.value = "";
      return;
    }

    onImageUrlChange("");
    onFileChange(file);
  }

  const activePreview = mode === "upload" ? filePreview : imageUrl.trim() && !urlBroken ? imageUrl.trim() : "";

  return (
    <div className="space-y-2.5 rounded-lg border border-zinc-200 bg-zinc-50/70 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-600">
          Product Image Source
        </span>

        <div className="inline-flex rounded-md border border-zinc-300 bg-white p-0.5 text-[11px] font-semibold">
          <button
            type="button"
            onClick={() => handleSelectMode("url")}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded transition cursor-pointer ${
              mode === "url" ? "bg-zinc-900 text-white" : "text-zinc-600 hover:text-zinc-900"
            }`}
          >
            <Link2 className="w-3 h-3" /> Image URL
          </button>
          <button
            type="button"
            onClick={() => handleSelectMode("upload")}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded transition cursor-pointer ${
              mode === "upload" ? "bg-zinc-900 text-white" : "text-zinc-600 hover:text-zinc-900"
            }`}
          >
            <Upload className="w-3 h-3" /> Upload File
          </button>
        </div>
      </div>

      {mode === "url" ? (
        <div className="space-y-1.5">
          <input
            type="url"
            value={imageUrl}
            onChange={(e) => {
              onFileChange(null);
              onImageUrlChange(e.target.value);
            }}
            placeholder="https://example.com/product-photo.jpg"
            className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-900 focus:outline-none focus:border-[#D71920]"
          />
          {urlBroken && imageUrl.trim() && (
            <p className="text-[11px] text-[#D71920]">
              Unable to load preview from that URL. Verify the link points directly to an image.
            </p>
          )}
        </div>
      ) : (
        <div className="space-y-1.5">
          <label className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-zinc-300 bg-white px-3 py-2.5 hover:border-[#D71920] transition cursor-pointer">
            <span className="text-xs text-zinc-600 truncate">
              {selectedFile
                ? `${selectedFile.name} (${(selectedFile.size / 1024).toFixed(0)} KB)`
                : "Choose JPG, JPEG, PNG, or WebP (max 5 MB)..."}
            </span>
            <span className="px-2.5 py-1 rounded bg-zinc-900 text-white text-[11px] font-semibold shrink-0">
              Browse
            </span>
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              onChange={handleFileInput}
              className="hidden"
            />
          </label>
          {fileError && <p className="text-[11px] text-[#D71920]">{fileError}</p>}
        </div>
      )}

      {/* Responsive Aspect-Safe Preview Container */}
      <div className="relative aspect-[16/9] w-full rounded-lg bg-zinc-900 border border-zinc-200 overflow-hidden flex items-center justify-center">
        {activePreview ? (
          <>
            <img
              src={activePreview}
              alt="Product preview"
              onError={() => {
                if (mode === "url") setUrlBroken(true);
              }}
              className="w-full h-full object-contain"
            />
            <button
              type="button"
              onClick={() => {
                onImageUrlChange("");
                onFileChange(null);
              }}
              title="Clear image"
              className="absolute top-2 right-2 p-1 rounded-md bg-black/75 text-white hover:bg-[#D71920] transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </>
        ) : (
          <div className="flex flex-col items-center gap-1 text-zinc-400 text-[11px]">
            <ImageIcon className="w-5 h-5 text-zinc-500" />
            <span>Image preview will appear here</span>
          </div>
        )}
      </div>
    </div>
  );
}
