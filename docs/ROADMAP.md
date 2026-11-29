# Roadmap

Open ideas and known gaps, for future sessions. Move items to done (or delete them) as they ship.

## Next candidates

- **Monthly freshness agent**: a scheduled cloud agent that re-verifies the two least recently checked tracks and opens a PR. Blocked on connecting GitHub to the owner's Claude account (`/web-setup`). Proposed: 1st of each month, 07:00 UTC, no connectors, never merges.
- **Weak-spots page**: accuracy per track and level from review history, with the bites to redo.
- **Review finished bites**: bring one question per completed bite back after 2, 6 and 12 weeks.
- **Notes per bite**: a personal note field, saved locally and included in export.
- **More practice**: SQL exercises in the browser (PGlite), TypeScript type challenges, a "find the bug" mode, system design prompts with a self-grading rubric, Java exercises if a JVM-in-browser option becomes practical.
- **Cheat sheets** per track, and visual explainers for the hardest ideas.
- **Listen-while-walking** lists (podcasts, talks) per track.
- **Career/freelancing** and **product thinking** tracks; **mobile** if needed.

## Known gaps

- Not every fact is verified against a primary source. Verified with web searches: the dated claims in most tracks (Nov 2026), the hacking and interview tracks, the newer case studies and postmortems, and the Spring Boot 4 / Spring AI / Modulith facts. Still written from model knowledge: older case studies (Snowflake, Instagram, Slack, Airbnb, Shopify, Stripe, Magic Pocket), Knight Capital details, many flashcard answers, the Spring Security, Testcontainers, Actuator and JPA bites, and the hardware and networking tracks (except certificate lifetimes and post-quantum TLS, which were verified).
- Some Spring Boot 4 details come from third-party blogs rather than the official release notes.
- Tested in headless Chrome only; not yet on real iPhone/Android devices (Safari's service worker, clipboard and sticky header behavior).
- No JSDoc type-checking yet (`tsc --checkJs` in CI would catch renamed-variable bugs).
- Gist sync was tested against a fake GitHub API only.
