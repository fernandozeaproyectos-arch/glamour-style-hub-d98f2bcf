import { useState } from "react";
/** A real photo with record-bound recovery; never an unrelated stock or generated card. */
export function CoverPhoto({
  src,
  alt,
  kind,
  id,
  className,
  loading = "lazy",
}: {
  src: string;
  alt: string;
  kind: "article" | "agenda";
  id: string;
  className?: string;
  loading?: "lazy" | "eager";
}) {
  const [stage, setStage] = useState(0);
  const recovery = `/api/public/cover-for/${kind}/${encodeURIComponent(id)}`;
  if (stage > 1 || !src)
    return (
      <div
        className={`${className ?? ""} flex items-center justify-center bg-muted text-muted-foreground p-5 text-sm`}
        role="img"
        aria-label="Fotografía pendiente de verificación"
      >
        Fotografía pendiente de verificación
      </div>
    );
  return (
    <img
      src={stage === 1 ? recovery : src}
      alt={alt}
      className={className}
      loading={loading}
      width={1200}
      height={630}
      onError={() => setStage((s) => s + 1)}
    />
  );
}
