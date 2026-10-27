import { useEffect, useRef, useState } from "react";
import type { ArticleCardData } from "./ArticleCard";
import { getRenderableArticleImage, recoverArticleImage } from "@/lib/article-images";
import { DEFAULT_FOCUS, focusFromSrc, type Focus } from "@/lib/subject-focus";

/** Reuses the local subject detector; only the viewport crop changes. */
export function HeroPhoto({ article, eager }: { article: ArticleCardData; eager: boolean }) {
  const imageRef = useRef<HTMLImageElement>(null);
  const requestRef = useRef(0);
  const [focus, setFocus] = useState<Focus>(DEFAULT_FOCUS);
  const [size, setSize] = useState({ width: 0, height: 0, naturalWidth: 0, naturalHeight: 0 });

  useEffect(() => {
    const image = imageRef.current;
    if (!image) return;
    const measure = () => setSize({
      width: image.clientWidth, height: image.clientHeight,
      naturalWidth: image.naturalWidth, naturalHeight: image.naturalHeight,
    });
    const observer = new ResizeObserver(measure);
    observer.observe(image);
    measure();
    return () => { observer.disconnect(); requestRef.current += 1; };
  }, []);

  const scale = size.naturalWidth && size.naturalHeight
    ? Math.max(size.width / size.naturalWidth, size.height / size.naturalHeight) : 0;
  // object-position is an offset in the overflow, not a source focal coordinate.
  const position = (source: number, viewport: number, point: number, target: number) => {
    const overflow = source * scale - viewport;
    if (overflow <= 0) return 50;
    return Math.max(0, Math.min(100, (source * scale * point - viewport * target) / overflow * 100));
  };

  // In tall photos cropped to a wide frame, keep heads in view: faces sit in the upper part.
  const portrait = size.naturalHeight > size.naturalWidth * 1.05;
  const focusY = portrait ? Math.min(focus.y, 0.16) : focus.y;
  return (
    <img
      ref={imageRef}
      src={getRenderableArticleImage(article)}
      alt={article.cover_image_alt ?? article.title}
      loading={eager ? "eager" : "lazy"}
      onError={(event) => recoverArticleImage(event.currentTarget, article)}
      onLoad={(event) => {
        const image = event.currentTarget;
        setSize({ width: image.clientWidth, height: image.clientHeight,
          naturalWidth: image.naturalWidth, naturalHeight: image.naturalHeight });
        const request = ++requestRef.current;
        setFocus(DEFAULT_FOCUS);
        void focusFromSrc(image.currentSrc || image.src).then((next) => {
          if (request === requestRef.current) setFocus(next);
        }).catch(() => { /* Keep the upper-center fallback if analysis is unavailable. */ });
      }}
      className="h-full w-full object-cover"
      style={{ objectPosition: `${position(size.naturalWidth, size.width, focus.x, 0.5)}% ${position(size.naturalHeight, size.height, focusY, portrait ? 0.3 : 0.38)}%` }}
      width={1920}
      height={1200}
    />
  );
}