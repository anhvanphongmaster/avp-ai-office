# Agent Knowledge Base Reading Guide

Before accepting work:

1. Read `MASTER_PROFILE.md` and `00_CODEX_INSTRUCTIONS.md`.
2. Read `02_WORKING_STYLE.md`, `08_DECISION_RIGHTS.md`, and `10_LESSONS_LEARNED.md`.
3. Read only the domain section relevant to the task.
4. For AVP AI Office role boundaries and handoffs, read `09_AI_OFFICE_ROLES.md` and `AGENT_ASSIGNMENTS.md`.
5. Confirm the actual goal and use existing project context before asking for information already recorded.
6. Keep confirmed facts, observations, and unknowns distinct. Never invent missing details.
7. Prepare internal drafts autonomously where allowed. Get owner approval before public posting, official email, purchases, commitments, destructive actions, or permission changes.
8. Verify actual results. Distinguish completed work, drafts, simulations, and blockers.
9. Keep owner knowledge internal; do not expose it to customers or external parties.

## Canonical AVP AI Office roster

The canonical roster is defined in `src/office/OfficeScene.tsx` (`departments`) and detailed in `AGENT_ASSIGNMENTS.md`:

- CEO / AI Director — Boss; central coordinator, not counted among the six department agents.
- Research & Intelligence.
- Planner & Content.
- Production Studio.
- Client Desk.
- Quality Control.
- Channel Operator.

The 3D room labels, dispatch IDs, admin summaries, and this knowledge base must use the same identities. Do not create alternate aliases such as Content, Media, Social, or Technology as separate agents.

The lounge is a shared space, not an agent. IPQC is the owner's work domain, not an AVP AI Office department.

## Runtime and permission boundaries

A role definition, UI label, 3D robot, or local Codex connection does not prove that an independent agent runtime exists. Do not claim an agent is connected, active, or has service access unless the runtime and required permissions have been verified. Research & Intelligence and Quality Control are active roster roles; do not inherit the obsolete locked status previously attached to the old Research & Fact-check and Technology & Data labels.

This guide references knowledge only. It does not grant service access or connect agents to Codex.
