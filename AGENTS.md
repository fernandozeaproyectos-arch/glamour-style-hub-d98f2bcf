# Project rules

- News inbox receives GitHub files at an immutable branch commit through the server-only official connector; receipt leases and the existing unique story fingerprint protect retries/concurrency. Intake never invokes publication or updates existing articles, and persistent receipts stop failed files after three attempts.

- Home slide photos reuse the browser-local subject-focus detector with overflow-aware crop coordinates; keep original images and other image placements untouched.

- Keep the editorial engine deterministic and free of AI calls; source trust, topic priority, attribution, and cover selection are rule-based so publishing remains auditable.
- The owner now authorizes AI-assisted original writing and autonomous publication through authenticated MCP scheduled tasks. Keep the server collection engine deterministic and its drafts private; the legacy EDITORIAL_PUBLISH_VERIFIED switch must not bypass that separation. Publish at most 50 articles daily in America/Bogota, with no filler or fabricated facts. The owner also authorized the international entertainment agenda; its entries remain separate from news quotas and can be published only with verified venues, source evidence and confirmed local dates.
- Use relevant real photographs with documented open licenses, credit, source links, and honest archive captions. The owner permits clearly labeled neutral editorial covers when no licensed photo exists; a typographic card must never be presented as a news photograph. Never imply a future event was photographed or attended.
- Agenda press-image selection requires exact event associations in image alt text or event-detail headings; generic listing sharing images are excluded to prevent unrelated or repeated covers.

- RSS engine (src/lib/rss-engine) publishes hourly with no AI: adapts only facts present in Spanish feed items via a phrase glossary, strips links/handles/boilerplate, dedupes by link fingerprint and title similarity, and publishes only when the source photo is stored as a stable managed copy (so covers never break). Shares the 5/hour and 50/day quota with the GitHub inbox.
- News covers render 16:9 through HeroPhoto (subject-focus crop, portrait photos biased to heads); originals stay untouched.
