# Phone ↔ Desktop connectivity POC

This is a deliberately read-only network test. It does **not** connect to the AVP task queue, AI runtime, SIWC, Codex, or Supabase. It only proves that an iPhone on the same private Tailscale network can reach a loopback service on the Windows Desktop through Tailscale Serve.

## Requirements

- Windows Desktop with Tailscale installed and signed in.
- iPhone with the Tailscale app installed and signed in to the **same tailnet**.
- HTTPS certificates enabled for the tailnet when prompted by Tailscale Serve.
- Do not enable Tailscale Funnel. Do not configure router port forwarding.

## 1. Start the local read-only test server

Open **PowerShell as Administrator** on Windows and run:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
& "$env:USERPROFILE\path\to\phone-bridge-poc.ps1"
```

Use the actual path where this script is saved. Keep this window open.

In a second Administrator PowerShell window, verify locally:

```powershell
Invoke-RestMethod http://127.0.0.1:18765/health
```

Expected: JSON with `status = online` and `readOnly = true`.

## 2. Publish privately to the tailnet

In the second Administrator PowerShell window:

```powershell
tailscale serve --bg 18765
tailscale serve status
```

Tailscale should print an HTTPS URL similar to:

```
https://<desktop-name>.<tailnet-name>.ts.net
```

Use the exact URL printed by your own Tailscale installation. Do not guess the hostname.

## 3. Test from iPhone

1. Connect the iPhone's Tailscale app to the same tailnet.
2. Open Safari on the iPhone.
3. Visit the exact HTTPS hostname from step 2, followed by `/health`.
4. Expected: JSON showing `status: online`.

The phone must be on the tailnet. If Tailscale is disconnected or the Windows PC is off, the endpoint must not be reachable.

## 4. Stop and clean up

On Windows:

```powershell
tailscale serve reset
```

Then press Ctrl+C in the PowerShell window running the script.

## Pass/fail criteria

- **PASS:** iPhone Safari receives the JSON health response while both devices are online in the same tailnet.
- **FAIL:** The phone cannot resolve/reach the HTTPS hostname, receives a certificate error, or cannot load `/health`. Record the exact error before changing firewall or network settings.
- Confirm that `tailscale funnel status` does not show this service as publicly exposed. This test uses Serve only.

## Security boundary

This POC exposes only a read-only health response. It intentionally has no pairing endpoint, task submission endpoint, queue access, or AI execution capability. Do not extend it by adding task routes before the application-level pairing, scoped authorization, origin checks, replay protection, rate limiting, and task-state reconciliation have been implemented and reviewed.
