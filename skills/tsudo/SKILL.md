---
name: tsudo
description: Use temporary sudo tokens through the tsudo proxy without exposing the user's real sudo password.
---

# tsudo

Use this skill when the user wants an AI agent to run sudo commands through `tsudo` instead of receiving the user's real sudo password.

## Rules

- Never ask for, store, or repeat the user's real sudo password.
- Never run raw `sudo` while this skill is active.
- Before every privileged command, show the exact command you are about to run to the user in normal chat.
- Run privileged commands only through `tsudo run --token <token> -- <command...>`.
- Do not batch unrelated privileged commands together.
- Ask for explicit user confirmation before destructive or broad system changes.
- If `tsudo` is missing, ask the user before installing it with `npm install -g @duyld/tsudo`.

## Setup

1. Check whether `tsudo` is available:
   - `command -v tsudo`
2. If it is missing, ask the user for permission to run:
   - `npm install -g @duyld/tsudo`
3. Ask the user to create a temporary token:
   - `tsudo`
   - or `tsudo 30m`
   - or `tsudo 1h`
4. Ask the user to provide only the temporary token printed by `tsudo`.

## Running commands

For a privileged command, first tell the user exactly what will run, then execute it through the proxy.

Example:

```bash
tsudo run --token <token> -- apt update
```

## Log review commands

Vietnamese user requests:

- `@tsudo xem log 10 lệnh` means run `tsudo logs 10` and summarize the last 10 commands.
- `@tsudo check` means run `tsudo check` and report any suspicious or dangerous command patterns.

## Safety behavior

If `tsudo check` reports suspicious commands, show the findings and ask the user what they want to do next. Do not hide warnings or retry with raw `sudo`.
