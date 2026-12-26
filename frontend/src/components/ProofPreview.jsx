import { useEffect, useState } from "react";
import { ExternalLink, FileText } from "lucide-react";
import { apiBlob } from "../services/api";

/** Shows a payment receipt: the protected uploaded file, the pasted link, or both. */
export function ProofPreview({ payment }) {
  const [objectUrl, setObjectUrl] = useState("");
  const [error, setError] = useState("");
  const file = payment.proof_file;

  useEffect(() => {
    if (!file) return undefined;
    let url = "";
    let active = true;
    apiBlob(`/accounting/payments/${payment.id}/proof`)
      .then((blob) => {
        if (!active) return;
        url = URL.createObjectURL(blob);
        setObjectUrl(url);
      })
      .catch((err) => active && setError(err.message));
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [payment.id, file?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const safeLink = /^https?:\/\//i.test(payment.proof_url || "") ? payment.proof_url : null;

  return (
    <div className="space-y-2.5">
      {file && error && <p className="text-[#D71920]">Could not load the receipt: {error}</p>}
      {file && !error && !objectUrl && (
        <div className="h-40 rounded-lg bg-zinc-500/15 animate-pulse" aria-label="Loading receipt" />
      )}
      {objectUrl &&
        (file.content_type === "application/pdf" ? (
          <div className="flex items-center gap-2 p-3 rounded-lg border border-zinc-500/30">
            <FileText className="w-5 h-5 text-[#D71920] shrink-0" />
            <span className="truncate font-medium">{file.filename}</span>
          </div>
        ) : (
          <img
            src={objectUrl}
            alt={`Payment receipt ${payment.reference_number}`}
            className="w-full max-h-[50vh] object-contain rounded-lg bg-black"
          />
        ))}
      <div className="flex flex-wrap gap-4">
        {objectUrl && (
          <a
            href={objectUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-[#D71920] hover:underline"
          >
            Open full size <ExternalLink className="w-3 h-3" />
          </a>
        )}
        {safeLink && (
          <a
            href={safeLink}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-[#D71920] hover:underline"
          >
            Open receipt link <ExternalLink className="w-3 h-3" />
          </a>
        )}
      </div>
      {!file && !safeLink && <p className="text-zinc-500">No receipt was attached.</p>}
    </div>
  );
}
