# Owner Memory Router

This file is the lightweight retrieval layer for the AVP Owner Knowledge Base. Read `MASTER_PROFILE.md` first, then load only the matching topic files. Do not paste the full profile into every agent prompt.

## Retrieval rules

1. Match the task to the topic tags below.
2. Read the listed source files before planning or asking questions.
3. Prefer newer owner-confirmed notes when a conflict exists. Record provenance and date when adding a memory.
4. Keep confirmed facts separate from observed patterns and open questions.
5. Never expose owner memory to external recipients.

## Topic map

| Task or topic | Read |
| --- | --- |
| General interaction, planning, correction | `02_WORKING_STYLE.md`, `08_DECISION_RIGHTS.md`, `10_LESSONS_LEARNED.md` |
| Owner identity and background | `01_OWNER_PROFILE.md` |
| Excel, Power Query, dashboards | `03_EXCEL_EXPERTISE.md` |
| IPQC | `04_IPQC_EXPERTISE.md` |
| AVP content, channels, voice | `05_CONTENT_AND_BRAND.md` |
| Website, software, AI tools | `06_PROJECTS.md`, `07_TOOLS_AND_WORKFLOWS.md` |
| Department routing | `09_AI_OFFICE_ROLES.md`, `08_DECISION_RIGHTS.md` |
| English teaching | `11_LEARNING.md` |

## Memory boundaries

- This router improves retrieval; it does not create a connected agent runtime or grant access to services.
- Exact platform account access, API availability, and permissions must be checked separately at implementation time.
- Research & Fact-check and Technology & Data remain locked unless the owner changes that decision.
- The office currently has no confirmed Customer Relations mail/Zalo integration, media automation, or publishing integration.
