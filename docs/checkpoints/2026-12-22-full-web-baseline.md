# AVP AI OFFICE — Full Web Baseline Checkpoint

- **Checkpoint ID:** AVP-WEB-BASELINE-2026-12-22-01
- **Captured at:** 2026-12-22
- **Purpose:** Immutable audit/rollback reference before the next implementation step (Desktop Task Service).
- **Repository:** [anhvanphongmaster/avp-ai-office](https://github.com/anhvanphongmaster/avp-ai-office)
- **Visibility:** Public (intentional; GitHub Free + GitHub Pages remains in use).
- **Branch:** `main`
- **Baseline commit:** [`991d8ddb701151586502343243403b65f9232a3a`](https://github.com/anhvanphongmaster/avp-ai-office/commit/991d8ddb701151586502343243403b65f9232a3a)
- **Baseline Git tree SHA:** `a1662ddd00b9fe1d43531c313032ff9341b5e266`
- **Git tree inventory:** 61 files, 14 directories; recursive tree response was not truncated.
- **Current app URL:** https://anhvanphongmaster.github.io/avp-ai-office/

## 1. What this checkpoint preserves

This checkpoint pins the exact complete repository state that existed immediately before the next implementation step. The baseline Git commit and tree SHA above are the source of truth for rollback and audit. The manifest below records every tracked blob path, its Git blob SHA, and byte size, including source, configuration, documentation, and binary 3D assets.

**Important:** This Markdown file is an audit pointer/manifest, not a second copy of all source and binary bytes. The full contents are preserved by Git at the exact baseline commit. To restore the baseline, check out commit `991d8ddb701151586502343243403b65f9232a3a` (or create a recovery branch from it). Do not reset `main` blindly; preserve later work before any rollback.

## 2. Deployment evidence at baseline

- Latest push deployment run for the baseline commit: [GitHub Actions run #462](https://github.com/anhvanphongmaster/avp-ai-office/actions/runs/51027025894)
- Run ID: `51027025894`
- Event: `push`
- Head SHA: `991d8ddb701151586502343243403b65f9232a3a`
- Run status: `completed`
- Run conclusion: `success`
- Created: `2026-12-22T09:52:17Z`
- Updated: `2026-12-22T09:53:14Z`

### Workflow jobs

- build: completed / success
- deploy: completed / success

The workflow definition is `.github/workflows/deploy-pages.yml`. Its build job completed dependency installation, `npm run build`, and Pages artifact upload; the deploy job completed the GitHub Pages deployment action. This confirms the GitHub Actions pipeline reported success. It is **not** an independent browser-based visual verification of every route or 3D scene.

## 3. Application baseline map

| Area | Baseline state |
|---|---|
| Frontend entry | `src/main.tsx` |
| Main application and task orchestration | `src/App.tsx` |
| 3D office, agents, rooms and scene behaviour | `src/office/OfficeScene.tsx` |
| Reporting workspace | `src/ReportsWorkspace.tsx` |
| Global UI styling | `src/styles.css` |
| Tauri native entry / Codex bridge | `src-tauri/src/lib.rs`, `src-tauri/src/main.rs` |
| Tauri configuration | `src-tauri/tauri.conf.json` |
| Frontend build configuration | `package.json`, `pnpm-lock.yaml`, `vite.config.ts`, TypeScript configs |
| GitHub Pages deployment | `.github/workflows/deploy-pages.yml` |
| Phone connectivity proof of concept | `scripts/phone-bridge-poc.ps1` |
| Runtime and phone bridge specifications | `docs/AI-RUNTIME-ARCHITECTURE.md`, `docs/MOBILE-DESKTOP-BRIDGE-CONTRACT.md`, `docs/PHONE-DESKTOP-CONNECTIVITY-POC.md` |
| Initial security review | `docs/SECURITY-REVIEW-2026-12-22.md` |
| 3D models | `public/models/**` |

## 4. Known implementation facts at baseline

- The repository is Public; no change to repository visibility is part of this checkpoint.
- The published surface is GitHub Pages. This checkpoint does not migrate hosting.
- Task records in the React app are currently persisted in browser `localStorage`; the authoritative Desktop-owned durable Task Service is not yet implemented.
- The current Rust layer launches the local Codex app-server and communicates over child-process stdin/stdout. That transport must not be exposed to the phone.
- The PowerShell phone bridge proof of concept is read-only health-only and must remain so.
- Pairing, revocable phone sessions, authenticated state APIs, durable shared task storage, and production remote task control are not implemented at this baseline.
- Tauri configuration currently has `app.security.csp: null`; hardening requires a policy tested against the app's actual WebGL/Three.js and asset loading.
- The existing 3D office design and scene are part of this baseline and are out of scope for the next backend/security step.

## 5. Baseline restrictions for subsequent work

1. Do not redesign or modify the 3D office, room geometry, agent positions/scales, camera, or movement unless explicitly requested.
2. Keep Codex unavailable from Web; enforce the restriction in native/backend dispatch, not only in React UI.
3. Do not add remote task mutation APIs until Desktop-owned durable state, pairing, session authorization, idempotency, rate limits, and negative security tests exist.
4. Do not expose a public listener, Tailscale Funnel, router port forwarding, RDP, shell, arbitrary filesystem access, or raw Codex JSON-RPC.
5. No API-key/paid-API fallback. SIWC remains blocked pending terms, license, and eligibility confirmation.
6. At every subsequent implementation checkpoint, create a **new** file under `docs/checkpoints/`; never overwrite this checkpoint.

## 6. Full repository file manifest

Columns: repository path, Git blob SHA at baseline, byte size.

| Path | Blob SHA | Bytes |
|---|---|---:|
| `.github/workflows/deploy-pages.yml` | `8c34cf71efa4c0ec01edb07f97ecf9bfa969ec50` | 916 |
| `.gitignore` | `292e7616b121e14dfe1af2ded2eecf77164a9017` | 85 |
| `docs/AGENT-BEHAVIOR-SPEC.md` | `f72b7ae84c2fd2b727d3f490369e731dd7f9a031` | 14404 |
| `docs/AI-RUNTIME-ARCHITECTURE.md` | `ab0419fe06feb59d069515d0fdd879e3ba0e1710` | 15451 |
| `docs/AVP_OWNER_PROFILE/00_CODEX_INSTRUCTIONS.md` | `af42ce3c0ee6a0a1044eb15eab3a2bbffaf5f3a7` | 1536 |
| `docs/AVP_OWNER_PROFILE/01_OWNER_PROFILE.md` | `092c88f9006d94797d2e8dbfabf84b24c3afba2f` | 1639 |
| `docs/AVP_OWNER_PROFILE/02_WORKING_STYLE.md` | `a5186f8fa40037bf2d04d14646af6434bdb99ec0` | 2550 |
| `docs/AVP_OWNER_PROFILE/03_EXCEL_EXPERTISE.md` | `c25c1778dc857e4a357f1a381decf195639676ab` | 3576 |
| `docs/AVP_OWNER_PROFILE/04_IPQC_EXPERTISE.md` | `1e42cb6beb16336a0e2357ec9f25fd97362932e6` | 2023 |
| `docs/AVP_OWNER_PROFILE/05_CONTENT_AND_BRAND.md` | `b9b0acc7dbb5fa6672ce243fbc958e31e7098f07` | 2338 |
| `docs/AVP_OWNER_PROFILE/06_PROJECTS.md` | `89f35ff3fc513f4abb3a00509552621ddebcd399` | 2127 |
| `docs/AVP_OWNER_PROFILE/07_TOOLS_AND_WORKFLOWS.md` | `cfd0f05fb7f1d8a948eb90746abd67073a252fb4` | 2073 |
| `docs/AVP_OWNER_PROFILE/08_DECISION_RIGHTS.md` | `6b96af1e7668e662348f6f7b460fad0a9b1a8deb` | 1225 |
| `docs/AVP_OWNER_PROFILE/09_AI_OFFICE_ROLES.md` | `cb7a829be5bae81b6ab122cb29c9d425283afcd2` | 4200 |
| `docs/AVP_OWNER_PROFILE/10_LESSONS_LEARNED.md` | `1c496331847fa6d76091f2c2c6d3c26f21ed81a5` | 2503 |
| `docs/AVP_OWNER_PROFILE/11_LEARNING.md` | `84dbb4d65ae6ee19f6c4ff05dc1ce688f1f1522e` | 1326 |
| `docs/AVP_OWNER_PROFILE/12_LONG_TERM_PROJECTS.md` | `0b1e49ca0f1ab5a2663c77ac48b9ffadfeba5948` | 677 |
| `docs/AVP_OWNER_PROFILE/13_KNOWLEDGE_BASE_MAINTENANCE.md` | `16a823359e50b392c2dc65af2a945a0a604fc3eb` | 858 |
| `docs/AVP_OWNER_PROFILE/14_CODEX_INTAKE_TASKS.md` | `e4de68d30414807bb8f9b563d80c304177fefb89` | 1531 |
| `docs/AVP_OWNER_PROFILE/AGENT_ASSIGNMENTS.md` | `fb7d2730dd54dd5568b6744b48744388e6b5e578` | 8445 |
| `docs/AVP_OWNER_PROFILE/AGENT_READING_GUIDE.md` | `97639eb04b5ae3d5bd8c740f898baf777d213867` | 2200 |
| `docs/AVP_OWNER_PROFILE/EVIDENCE_STATUS.md` | `16e6604aefd7e43f029020041f3fe6e4728a6ace` | 1140 |
| `docs/AVP_OWNER_PROFILE/MASTER_PROFILE.md` | `8168cb62b1dbe290c7470fc2b1104122159f99a9` | 1629 |
| `docs/AVP_OWNER_PROFILE/OWNER_MEMORY_ROUTER.md` | `f579e60b7c76023d6b6c2e4c7795ccd085770a0d` | 1661 |
| `docs/MOBILE-DESKTOP-BRIDGE-CONTRACT.md` | `649442cd06053c1f38945e12ea056997a0f7f0ff` | 8066 |
| `docs/PHONE-DESKTOP-CONNECTIVITY-POC.md` | `eb4d5d14d1a7418fc259d9677c70529feb6739f0` | 2787 |
| `docs/SECURITY-REVIEW-2026-12-22.md` | `b95414db0b6f13b40efd28fb4cc5c8a843901ad0` | 8699 |
| `index.html` | `ddf178c32eb3397f3265d7ff9a512adc57e2f3af` | 452 |
| `package.json` | `313818cd8ace0c8c8dc8e26c8b53f4139cfd7a4c` | 717 |
| `pnpm-lock.yaml` | `5d2a05ae406102c728dbceeacd343dd2e16abf02` | 60300 |
| `pnpm-workspace.yaml` | `5ed0b5af0d45919f64c66edfb16a5f4512461fa1` | 29 |
| `public/models/ASSET_SOURCES.md` | `7329d6958d3b2788e539c98a6a85de8e09a023c1` | 1045 |
| `public/models/characters/man-in-long-sleeves.glb` | `41d21876d6d018506064251bc75bea7a8e086d01` | 503988 |
| `public/models/characters/man-in-suit.glb` | `d5309cdc6ace341f308ee7525637701587926c59` | 583416 |
| `public/models/characters/man.glb` | `938feebca107e40a6e6d9a5a24856c65ff07a41a` | 493196 |
| `public/models/characters/woman-casual.glb` | `a1c76be94f94bd7ac0ddbdf9407b82c42ae2c280` | 586108 |
| `public/models/characters/woman-in-dress.glb` | `9df9fd9d98f0f0a44026c8d14d2bcfe3d56d81ce` | 481600 |
| `public/models/characters/woman.glb` | `23c793a5528ddf1598ac38103bcf8e674062a2c7` | 510392 |
| `public/models/furniture/bookcase.glb` | `f77d70e7f791af60215f850399b6d8c43e642e9e` | 589464 |
| `public/models/furniture/desk.glb` | `6c4e8d7143d4c261c367dac431ec22a1faa4e2fe` | 135916 |
| `public/models/furniture/door.glb` | `bd35bd65910a264f14baf3f3c3477a0eddc2d0a8` | 46136 |
| `public/models/furniture/office-chair.glb` | `d2e1f1c2acb886a54a3746a4d68b5aa7eaf09f38` | 115760 |
| `public/models/furniture/sofa.glb` | `9b96288abb21f287e6be26dbf8ba988637b5d500` | 129812 |
| `README.md` | `a2860a9dbce193e5c96cbb7ef0e560dea9796ca2` | 8061 |
| `scripts/phone-bridge-poc.ps1` | `b6a7bf4dc1a5ebb38b325b9ba1eaa70f7e3beecc` | 2361 |
| `src-tauri/build.rs` | `d860e1e6a7cac333c3cc0bc9cb67faf286b07d69` | 39 |
| `src-tauri/Cargo.lock` | `e7bd7a065daeb9ad820e07e9c0f9f31da2fcc4a5` | 95851 |
| `src-tauri/Cargo.toml` | `d00acb7ad422d15253cbac7393973f6961749221` | 358 |
| `src-tauri/icons/icon.ico` | `18c08553940ddb396f7b046c89b515fa8f09eb17` | 4286 |
| `src-tauri/src/lib.rs` | `89535ffa78e9a03a6118caf1a62fd8fc9071960e` | 5725 |
| `src-tauri/src/main.rs` | `bd40d1cd5e9bda78d544e47847aa4f0994ed2fcf` | 112 |
| `src-tauri/tauri.conf.json` | `8899b1cd2f807214dce8db81c3d8b625b10d7643` | 837 |
| `src/App.tsx` | `623207c84cd3b2731c99b5bd55c44adaa46fa921` | 67022 |
| `src/main.tsx` | `358970169a500e80c018c66509599f440b52a499` | 238 |
| `src/office/OfficeScene.tsx` | `473df434c87df68b06a1409dc6751a2195971af0` | 114236 |
| `src/ReportsWorkspace.tsx` | `16d7ba7ec9c958ccae397f65be60a7bdad3180c7` | 9050 |
| `src/styles.css` | `dda1977aa45bdf2bb32f715c466e435654a8facd` | 58120 |
| `tsconfig.app.json` | `76bed50f9d3b048b7effced8133dc798aba7e3bd` | 616 |
| `tsconfig.json` | `1ffef600d959ec9e396d5a260bd3f5b927b2cef8` | 119 |
| `tsconfig.node.json` | `4d19ae8f2d9a3fca9af61231149468f4cb20d938` | 513 |
| `vite.config.ts` | `417d15855219ece5ac1f11bcecbf7556cdfd0857` | 451 |

## 7. Rollback reference

- Exact baseline: `991d8ddb701151586502343243403b65f9232a3a`
- Exact tree: `a1662ddd00b9fe1d43531c313032ff9341b5e266`
- Commit URL: https://github.com/anhvanphongmaster/avp-ai-office/commit/991d8ddb701151586502343243403b65f9232a3a
- Actions evidence: https://github.com/anhvanphongmaster/avp-ai-office/actions/runs/51027025894

This checkpoint is a record of the state before the next implementation step. A later checkpoint must identify its own baseline commit and must never rewrite this file.
