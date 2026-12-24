# Codex Local — PC2 setup

This adapter is optional. It is required only for CEO plan items with the `code_workspace` capability.

## 1. Install Codex CLI on Windows PC2

Open PowerShell and run the official OpenAI installer:

```powershell
powershell -ExecutionPolicy ByPass -c "irm https://chatgpt.com/codex/install.ps1 | iex"
```

Alternatively, when Node.js/npm is already installed:

```powershell
npm install -g @openai/codex
```

Official installation instructions: https://github.com/openai/codex

## 2. Sign in

Open a new PowerShell window and run:

```powershell
codex login
codex login status
codex --version
```

Sign in with the intended ChatGPT account. AVP AI OFFICE does not capture or store Codex credentials; the CLI uses its own local authentication store.

## 3. Prepare the restricted workspace

Open the AVP Codex panel and click **MỞ WORKSPACE**. The adapter creates:

`%USERPROFILE%\Documents\AVP AI OFFICE\Workspace`

Clone or copy the project repository into this folder. Do not put credentials, personal documents, or unrelated files there.

## 4. What the current adapter can do

- It is dispatchable only for the **Web & Technology** Agent.
- It uses `codex exec --json` with `--sandbox workspace-write`, `--ask-for-approval never`, and `--ephemeral`.
- It has a 10-minute task timeout and captures the final Agent message for Owner review.
- It never uses `--yolo` or `danger-full-access`.
- It does not access arbitrary folders, open Excel, operate the Windows GUI, publish, deploy, or push changes to GitHub.
- Tasks requiring local file permissions outside the Codex workspace or Windows GUI remain blocked until the relevant Tool Gateway and GUI adapters are implemented.

## 5. Verification

In AVP AI OFFICE, open **Kết nối hệ thống** and choose **KIỂM TRA CODEX**. The adapter should report:
- Codex CLI: **ĐÃ CÀI**
- Login: **ĐÃ XÁC THỰC**
- Version: a non-empty CLI version

Then use **MỞ WORKSPACE** to verify the workspace folder exists. A task requiring code-workspace access is dispatched only after an Owner approves its CEO plan and the Core confirms the Codex runtime is available.
