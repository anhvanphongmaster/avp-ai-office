# Checkpoint — AVP architecture and product documents v0.2 review package

- Date: 2026-12-23 (Asia/Ho_Chi_Minh)
- Branch: docs/avp-architecture-v0.2-review
- Base branch: main
- Base SHA: d12a8ce2bb8d53661fb4d43a9c90346450ed2d1e
- Scope: documentation only; reconstructed eight v0.2 documents from the approved discussion summary.
- Added directory: docs/architecture-v0.2/
- Documents: README/index plus 01 Business Requirements, 02 Workflow Design, 03 Department Governance, 04 Agent Specifications, 05 System Architecture, 06 Data & Permission Model, 07 Integration Plan, 08 Test & Acceptance.
- Architecture decision carried forward: ADR-001 Shared Platform — Isolated Logical Agents — Pluggable Runtimes.
- No application source, 3D scene, runtime implementation, database schema, secrets, production data or deployment configuration changed.
- No build/test workflow was run because this change contains Markdown documentation only. CI status: not run / not applicable at this checkpoint.
- No deployment performed.
- Main remains unchanged. Review branch can be discarded without rollback to production.
- Reconciliation note: existing README and PROJECT-HANDOFF contain earlier runtime/database/bridge assumptions. The new index explicitly distinguishes older repository statements from the v0.2 review baseline; it does not silently overwrite or delete legacy documents.
- Known limitations: this is a reconstruction from the available summary, not a verbatim recovery of the original WritingBlocks. Owner review is required before treating all proposed details as normative.
- Next: review the eight documents and conflict table; revise approved decisions; only after explicit approval, create implementation plan/ADRs and begin code work.
