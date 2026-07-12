import { useEffect, useState } from "react";

/**
 * Floating language toggle (ES <-> EN) using Google Translate widget.
 * Shows MX flag when current is Spanish (click to switch to English),
 * shows US flag when current is English (click to switch back to Spanish).
 */
declare global {
  interface Window {
    google?: any;
    googleTranslateElementInit?: () => void;
  }
}

function getCurrentLang(): "es" | "en" {
  if (typeof document === "undefined") return "es";
  const m = document.cookie.match(/googtrans=\/[a-z]+\/([a-z]+)/i);
  return (m?.[1] as "es" | "en") === "en" ? "en" : "es";
}

function setLang(target: "es" | "en") {
  // googtrans cookie controls Google Translate. /es/en => translate es -> en.
  const value = `/es/${target}`;
  const host = window.location.hostname;
  document.cookie = `googtrans=${value}; path=/`;
  // Also set on parent domain (e.g. .glamouryestilo.com)
  const parts = host.split(".");
  if (parts.length > 1) {
    const root = "." + parts.slice(-2).join(".");
    document.cookie = `googtrans=${value}; domain=${root}; path=/`;
  }
  window.location.reload();
}

export function LanguageToggle() {
  const [lang, setLangState] = useState<"es" | "en">("es");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setLangState(getCurrentLang());

    if (document.getElementById("google-translate-script")) return;

    window.googleTranslateElementInit = () => {
      new window.google.translate.TranslateElement(
        {
          pageLanguage: "es",
          includedLanguages: "es,en",
          autoDisplay: false,
          layout: 0,
        },
        "google_translate_element"
      );
    };

    const s = document.createElement("script");
    s.id = "google-translate-script";
    s.src = "//translate.google.com/translate_a/element.js?cb=googleTranslateElementInit";
    s.async = true;
    document.body.appendChild(s);
  }, []);

  const next: "es" | "en" = lang === "es" ? "en" : "es";
  const label = lang === "es" ? "Translate to English" : "Traducir a Español";

  if (!mounted) return null;

  return (
    <>
      {/* Hidden container that Google Translate injects into */}
      <div id="google_translate_element" style={{ display: "none" }} />

      <style>{`
        /* Hide the Google Translate top banner & branding */
        .goog-te-banner-frame.skiptranslate,
        .goog-te-gadget,
        .goog-logo-link,
        #goog-gt-tt,
        .goog-tooltip,
        .goog-tooltip:hover { display: none !important; }
        body { top: 0 !important; }
        /* Remove highlight on translated elements */
        .goog-text-highlight { background: transparent !important; box-shadow: none !important; }
      `}</style>

      <button
        type="button"
        onClick={() => setLang(next)}
        aria-label={label}
        title={label}
        className="fixed bottom-6 right-6 z-[9999] group flex items-center gap-2 rounded-full border border-border bg-background/90 backdrop-blur px-4 py-3 shadow-lg hover:shadow-xl transition-all hover:scale-105 notranslate"
        translate="no"
      >
        <FlagIcon code={lang === "es" ? "mx" : "us"} />
        <span className="text-xs font-medium uppercase tracking-widest">
          {lang === "es" ? "ES" : "EN"}
        </span>
        <span className="text-muted-foreground text-xs">→</span>
        <FlagIcon code={next === "es" ? "mx" : "us"} />
        <span className="text-xs font-medium uppercase tracking-widest">
          {next === "es" ? "ES" : "EN"}
        </span>
      </button>
    </>
  );
}

function FlagIcon({ code }: { code: "mx" | "us" }) {
  if (code === "mx") {
    return (
      <svg width="22" height="16" viewBox="0 0 6 4" aria-hidden className="rounded-sm shadow-sm">
        <rect width="2" height="4" fill="#006847" />
        <rect x="2" width="2" height="4" fill="#fff" />
        <rect x="4" width="2" height="4" fill="#ce1126" />
        <circle cx="3" cy="2" r="0.5" fill="#a97142" />
      </svg>
    );
  }
  return (
    <svg width="22" height="16" viewBox="0 0 19 10" aria-hidden className="rounded-sm shadow-sm">
      <rect width="19" height="10" fill="#fff" />
      <rect y="0" width="19" height="0.77" fill="#b22234" />
      <rect y="2" width="19" height="0.77" fill="#b22234" />
      <rect y="4" width="19" height="0.77" fill="#b22234" />
      <rect y="6" width="19" height="0.77" fill="#b22234" />
      <rect y="8" width="19" height="0.77" fill="#b22234" />
      <rect width="8" height="5.38" fill="#3c3b6e" />
    </svg>
  );
}
