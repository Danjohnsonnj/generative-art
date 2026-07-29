# Generative Art Canvas - Handoff

**Goal:** Build a programmable generative art canvas for organic, recursive, style-rich abstract art — modernist/ink/Bauhaus-inspired, not cheesy fractal kitsch.

**Current phase:** Phase 8 - Second composition system
**Next action:** Await user acceptance of the Phase 8 hard UAT (create/fork `ink-growth` in both v1 styles; confirm asymmetry, negative space, non-binary-tree defaults). Do not start Phase 9 until accepted. After acceptance: start Slice 9.1 from `docs/_handoff/implementation-plan.md`.

**Hard invariants:** Preserve exact checkpoint rendering across engine evolution. The shipped tool has no build step and supports both solo exploration and agent-guided extension.

**Required reading (this phase):**

- docs/_handoff/lessons.md - reusable toolkit; reuse before re-deriving
- docs/_handoff/implementation-plan.md - approved plan; Phase 8 section names exact files/verify per slice
- docs/_handoff/tech-brief.md - Geometry IR, style compatibility, anti-fractal art direction
- docs/extension-guide.md - agent extension entry; system registration and IR rules
- docs/_handoff/process.md - cold-start, extension, and commit discipline

**Index (load on demand):**

- product-brief.md - background, goals, rationale, non-goals, boundaries
- tech-brief.md - technical contracts, feasibility limits, and material risks
- phases.md - phases + per-phase verify steps
- implementation-plan.md - exact files, sequencing, and verification per Phase 4-10 slice
- process.md - how we work (read before committing)
- progress-log.md - dated history of decisions/learnings/overwrites
- lessons.md - curated, accreted toolkit (carried in Required reading)
- docs/extension-guide.md - extension mechanics (carried in Required reading for this phase)

**Open decisions:** None blocking. Chrome direction is approved and recorded in `lessons.md`. Phase 5, Phase 6, and Phase 7 hard UATs accepted 2026-07-11. Phase 8 agent Chrome UAT recorded 2026-07-29; awaiting user acceptance.
**Last updated:** 2026-07-29 after Slices 8.1–8.2 complete + agent Chrome hard UAT pass; awaiting user Phase 8 acceptance before Phase 9.
