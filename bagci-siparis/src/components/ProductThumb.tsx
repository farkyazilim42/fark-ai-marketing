import { useState } from "react";

export function ProductThumb({ imageSrc }: { imageSrc?: string | null }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (!imageSrc || failedSrc === imageSrc) {
    return <span className="thumb thumb-empty" aria-hidden="true" />;
  }
  return (
    <img
      className="thumb thumb-photo"
      src={imageSrc}
      alt=""
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailedSrc(imageSrc)}
    />
  );
}
