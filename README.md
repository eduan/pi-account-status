# pi-account-status

Pi extension that shows the current model account/auth source in the status bar and adds a quick account lookup command.

## What it shows

- OAuth account IDs when Pi stores one, such as OpenAI Codex `accountId`.
- GitHub Enterprise URL when available for Copilot credentials.
- Safe auth source for API-key providers, such as `api_key`, `env:ANTHROPIC_API_KEY`, `runtime --api-key`, or `models.json`.

It never prints API key values.

## Install

```bash
pi install git:github.com/eduan/pi-account-status
```

Then reload Pi:

```text
/reload
```

## Commands

```text
/account-id
/account-id openai-codex
```

With no argument, `/account-id` reports the current model provider. Pass a provider id to inspect a specific provider.

## Status bar

The extension adds a compact footer status like:

```text
acct: openai-codex ec13…9cb4
```

For providers without a stored account id, it shows the safe credential source instead.
