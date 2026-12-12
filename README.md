# Cosmic Ephemeris for Claude Code

Calculate natal charts, astrocartography, Vedic charts, lunar events and other
astronomical or astrological data through Cosmic Ephemeris. This plugin provides
78 calculation operations, three supplemental operations, and a free local
request-schema lookup. Natal context can return Markdown, JSON or XML.

Version 0.1.2 is a Claude directory submission candidate. It is not an approved
directory listing. Local MCP servers require a Verified submitting organization;
the directory must validate and review this version before publication.

## Requirements and setup

Use a current Claude Code version that supports plugin user configuration, with
Node.js 22 or newer available on PATH. Node.js 24 is recommended. Install Node
using the official instructions at https://nodejs.org/en/download.

Create a Cosmic account at
https://cosmicephemeris.com/signup.html?source=claude_plugin, or use your existing
account. This link records signup attribution only, not plugin installation or
usage telemetry. Create a scoped API key at
https://cosmicephemeris.com/api-keys.html and choose a bounded monthly key budget.
For a birth chart, allow `astro:birth-chart`; other operations need their own
scopes and plan entitlement.

When enabling the plugin, enter your key in the masked **Cosmic Ephemeris API
key** configuration field. Claude manages this sensitive setting in its
credential store. Do not paste a key into chat or place it in a project file,
command argument, or plugin source. If the setting is unavailable, update your
Claude client before using this package.

For a local pre-publication test, download this repository's source, extract it,
and launch Claude Code with its plugin directory:

```sh
claude --plugin-dir /absolute/path/cosmic-ephemeris-plugin
```

Use `/mcp` to inspect the connection. This local server requires a host capable
of running Node.js; it does not supply calculation tools in browser-only chats.

## Try it

Start with a free local lookup:

> Use Cosmic Ephemeris to show the request fields for natal-context and explain
> how to request Markdown. Do not run a calculation.

For one authorized calculation using synthetic data:

> Use my Cosmic allowance for one birth chart: January 1, 1990, 12:00,
> America/New_York, latitude 40.7128, longitude -74.006. Explain the returned
> calculation facts. Do not retry if it fails.

The tools are `cosmicephemeris_schema`, `cosmicephemeris_calculate` and
`cosmicephemeris_symbolic`. Schema lookup reads the bundled JSON contract files
without sending a request or using Cosmic quota.

## Execution, data and limits

The plugin starts the bundled, readable `server.mjs` with Node.js. It uses Node's
built-in libraries only; it does not install packages or download executable
code. It reads its bundled schema files and the one credential explicitly
configured for this plugin. It has no filesystem tool or arbitrary URL tool.

For calculation calls, the adapter sends the selected operation and user inputs
only to https://api.cosmicephemeris.com/mcp. Inputs can include personal birth
dates, times and locations. The configured key is sent only in the HTTP
Authorization header to that endpoint. Redirects and automatic retries are
disabled. The response returns to Claude and becomes conversation content.

The adapter does not persist credentials, calculation inputs or outputs and
adds no telemetry. Claude manages its credential and conversation storage;
Cosmic processes API requests under https://cosmicephemeris.com/privacy.html.
This statement about the adapter is not a claim that Claude or Cosmic retains
no service data. Use synthetic data for testing and avoid unnecessary personal
information in conversations.

Existing Cosmic plan, scope, account quota, key budget and concurrency limits
apply. Calculations use the account's allowance, including admitted failures.
There is one active calculation per adapter process, a 256 KiB request limit,
an 8 MiB response limit and a 90-second deadline. Other processes still need
coordination. Timeouts or cancellations may consume quota. Select only needed
map exports; use the ordinary SDK for larger responses.

Calculations and symbolic readings are not scientifically validated predictions
or professional advice. Distinguish calculated facts from interpretations.
API use is subject to Cosmic's terms and applicable source-data notices.

- Documentation: https://cosmicephemeris.com/docs.html
- Terms: https://cosmicephemeris.com/terms.html
- Privacy: https://cosmicephemeris.com/privacy.html
- Support: https://cosmicephemeris.com/contact.html
- Codex and the separate direct-install package: https://cosmicephemeris.com/docs-plugins.html
