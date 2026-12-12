# Cosmic Ephemeris developer plugin 0.1.1

Use Cosmic calculations from local Codex and Claude Code sessions. Includes
78 calculation operations, three supplemental operations, a free local schema
lookup, and guidance for building astrology applications. Requires Node.js 22+
on PATH (Node.js 24 recommended) and your own Cosmic API key for calculations.
No npm installation or AI API key is required by the adapter.

This is a directly distributed developer package. It is not an approved listing
in either platform's public directory and does not connect browser-only chats.

## Get the package

Download and inspect the text installer:

https://cosmicephemeris.com/downloads/cosmic-ephemeris-plugin-0.1.1.mjs

Run it with a new directory as its only argument:

```sh
node cosmic-ephemeris-plugin-0.1.1.mjs ./cosmic-ephemeris-developer
```

The installer only extracts bundled plugin files to that directory. It does not
read credentials, change client settings, download dependencies, or overwrite
an existing directory. Keep the extracted directory after installation.

## Create a Cosmic account

If you do not already have an account, use the link for your client:

- [Codex signup](https://cosmicephemeris.com/signup.html?source=codex_plugin)
- [Claude Code signup](https://cosmicephemeris.com/signup.html?source=claude_plugin)
- [Other developer client](https://cosmicephemeris.com/signup.html?source=developer_plugin)

These links record a referral label when you register. They do not track plugin
installs or subsequent usage, and do not change your price, quota or access.
Existing customers can go directly to API keys.

## Set up credentials

Create a scoped key in https://cosmicephemeris.com/api-keys.html and set a
bounded monthly key budget. For a birth chart, allow `astro:birth-chart`.
Other operations require their corresponding scopes and plan entitlement.

Supply `COSMICEPHEMERIS_API_KEY` through the environment used to launch the
coding client. For a Bash terminal, this hidden prompt avoids putting the key
in shell history; run it yourself, outside the assistant's tool execution:

```sh
read -r -s -p 'Cosmic API key: ' COSMICEPHEMERIS_API_KEY
export COSMICEPHEMERIS_API_KEY
printf '\n'
```

Launch the client from that same terminal. Other shells can use an equivalent
secret-manager/environment setup. GUI clients need their host's environment
configured; they may not inherit terminal variables. Never paste a key into a
chat, command argument, plugin manifest, project file or browser code.

## Codex

From the directory containing the extracted package:

```sh
codex plugin marketplace add ./cosmic-ephemeris-developer
codex plugin add cosmic-ephemeris@cosmic-ephemeris-developer
codex
```

Use a new session after installing. If the client does not support plugin
installation, its direct MCP fallback is:

```sh
codex mcp add cosmic-ephemeris -- node /absolute/path/cosmic-ephemeris-developer/plugins/cosmic-ephemeris/server.mjs
```

For that fallback, add `env_vars = ["COSMICEPHEMERIS_API_KEY"]` under
`[mcp_servers.cosmic-ephemeris]` in your Codex configuration. The fallback loads
the tools and initialization guidance; it does not install the bundled skill.
Use one installation method, to avoid duplicate tools.

## Claude Code

```sh
claude plugin marketplace add ./cosmic-ephemeris-developer
claude plugin install cosmic-ephemeris@cosmic-ephemeris-developer
claude
```

Alternatively, load the plugin directly for one session:

```sh
claude --plugin-dir /absolute/path/cosmic-ephemeris-developer/plugins/cosmic-ephemeris
```

Use `/mcp` to inspect the connection. Enable the plugin if requested. Restart
the client after changing its environment. Do not enable blanket approval for
metered calls without considering your allowance and key budget.

## Try it

Start without a billable call:

> Use Cosmic Ephemeris to show the request fields for natal-context and explain
> how to request Markdown. Do not run a calculation.

Then, if you want one live synthetic calculation:

> Use my Cosmic allowance for one birth chart: January 1, 1990, 12:00,
> America/New_York, latitude 40.7128, longitude -74.006. Explain the returned
> calculation facts. Do not retry if it fails.

The adapter supplies three tools: `cosmicephemeris_schema`,
`cosmicephemeris_calculate`, and `cosmicephemeris_symbolic`.
Schema lookup uses the bundled contract and no network. Calculation inputs are
sent only to `https://api.cosmicephemeris.com/mcp`; credentials are supplied only
in its HTTP Authorization header. Redirects and automatic retries are disabled.
The package contains no telemetry, filesystem tool or arbitrary URL tool.

## Limits and privacy

- Existing plan, scope, budget, account quota and concurrency limits apply.
- One calculation per adapter process; other processes still need coordination.
- 256 KiB request limit, 8 MiB response limit, 90-second adapter deadline.
  Timeout/cancellation/oversized responses may still consume quota. Select only
  necessary exports for large maps. Use the ordinary SDK for larger responses.
- The local transport supports MCP initialize-based revisions 2024-11-05,
  2025-03-26, 2025-06-18 and 2025-11-25. It translates calls to Cosmic's remote
  stateless 2026-07-28 contract. It does not add OAuth or change the public API.
- Results enter your coding assistant's conversation and are subject to that
  provider's data settings. Cosmic's privacy policy applies to API processing.
- The installer and adapter do not persist keys or calculation results. Your
  client may retain conversations; avoid unnecessary personal data in examples.

API terms: https://cosmicephemeris.com/terms.html

Privacy: https://cosmicephemeris.com/privacy.html

Support: https://cosmicephemeris.com/contact.html

## Public directory publication

The direct package can be tested before buying a Claude subscription for
directory submission. Publishing is a separate step, subject to review.
OpenAI currently restricts public local-MCP submissions to approved partners.
A general remote-directory version would require an interactive OAuth flow;
Cosmic's machine client-credentials token is not that flow.

## Development

From the Cosmic repository root, with backend dependencies available:

```sh
node integrations/agent-plugins/build.mjs
node --test integrations/agent-plugins/plugin.test.mjs
node integrations/agent-plugins/build.mjs --check
```

The catalog is generated from the actual gateway tools and public OpenAPI
contracts. Regenerate after changing either. Bump the package version and
download filename when releasing changed behavior or request contracts.
