#!/usr/bin/env node
// Local stdio adapter; all calculations stay on Cosmic's authenticated gateway.
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

export const VERSION = '0.1.2';
const REMOTE = 'https://api.cosmicephemeris.com/mcp';
const REMOTE_VERSION = '2026-07-28';
const VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const MAX_INPUT = 256 * 1024;
const MAX_RESPONSE = 8 * 1024 * 1024;
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const exact = (value, keys) => object(value) && Object.keys(value).every(key => keys.includes(key));
const instructions = 'Use schema lookup before calculating. Calculations send inputs to Cosmic Ephemeris and consume the connected account allowance, including admitted failures. Use explicit user inputs and authorization for metered calls. Make one calculation at a time. Never automatically retry or expose credentials. Natal Markdown and astrocartography are available.';

class RpcError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}
function result(value, isError = false) {
  return { content: [{ type: 'text', text: JSON.stringify(value) }], structuredContent: value, isError };
}

export function createAdapter({ catalog, apiKey = '', fetchImpl = globalThis.fetch, timeoutMs = 90000 }) {
  let initialized = false;
  let ready = false;
  let busy = false;
  let sequence = 0;
  const active = new Map();
  const tools = catalog.tools.map(tool => ({ ...tool,
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: false, openWorldHint: true },
  }));
  const names = new Set(tools.map(tool => tool.name));
  const schemaTool = {
    name: 'cosmicephemeris_schema', title: 'Look up Cosmic request fields and examples',
    description: 'Read a bundled request contract without an API call or quota charge. Choose a calculation or symbolic operation. Returns exact fields, referenced schemas, examples and the authoritative documentation URL. Use before making a metered calculation.',
    inputSchema: { type: 'object', additionalProperties: false,
      properties: { operation: { type: 'string', enum: Object.keys(catalog.operations).sort() } }, required: ['operation'] },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  };
  const redact = value => apiKey ? JSON.parse(JSON.stringify(value).split(apiKey).join('[REDACTED]')) : value;

  async function calculate(params, id) {
    const { operation, input } = params.arguments;
    const entry = Object.hasOwn(catalog.operations, operation) ? catalog.operations[operation] : null;
    if (!entry || entry.tool !== params.name || !object(input)) throw new RpcError(-32602, 'Unknown operation or invalid input. Use cosmicephemeris_schema.');
    if (!apiKey || apiKey.startsWith('${')) return result({ error: 'Configure the Cosmic Ephemeris API key in the masked plugin setting, then reconnect the plugin. Never paste a key into chat.' }, true);
    if (/[\r\n]/u.test(apiKey)) return result({ error: 'The configured credential is invalid. Check it outside chat.' }, true);
    if (busy) return result({ error: 'A calculation is already running in this adapter. Wait for it to finish; this request was not sent.' }, true);
    busy = true;
    const controller = new AbortController();
    active.set(id, controller);
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const remoteId = ++sequence;
    try {
      const response = await fetchImpl(REMOTE, {
        method: 'POST', redirect: 'error', signal: controller.signal,
        headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream',
          Authorization: `Bearer ${apiKey}`, 'MCP-Protocol-Version': REMOTE_VERSION,
          'Mcp-Method': 'tools/call', 'Mcp-Name': params.name },
        body: JSON.stringify({ jsonrpc: '2.0', id: remoteId, method: 'tools/call', params: {
          name: params.name, arguments: { operation, input },
          _meta: { 'io.modelcontextprotocol/protocolVersion': REMOTE_VERSION,
            'io.modelcontextprotocol/clientCapabilities': {},
            'io.modelcontextprotocol/clientInfo': { name: 'cosmic-ephemeris-developer-plugin', version: VERSION } },
        } }),
      });
      const reader = response.body?.getReader();
      if (!reader) throw new Error('Missing response');
      const chunks = [];
      let bytes = 0;
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          bytes += value.byteLength;
          if (bytes > MAX_RESPONSE) { await reader.cancel(); throw new Error('Response too large'); }
          chunks.push(Buffer.from(value));
        }
      } finally { reader.releaseLock(); }
      let message;
      try { message = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { message = null; }
      if (!response.ok || message?.error) {
        return result({ status: response.status,
          error: response.status === 401 ? 'Credential missing, invalid or expired.'
            : response.status === 403 ? 'Check key scope, account access and plan entitlement.'
              : 'Cosmic rejected the request. Inspect quota, request fields and service availability before deciding whether to retry.',
          ...(response.headers.get('retry-after') ? { retryAfter: response.headers.get('retry-after') } : {}),
          retried: false }, true);
      }
      if (message?.jsonrpc !== '2.0' || message.id !== remoteId || !object(message.result?.structuredContent)
          || typeof message.result?.isError !== 'boolean') throw new Error('Invalid response');
      return result(redact(message.result.structuredContent), message.result.isError);
    } catch {
      return result({ error: 'Calculation response unavailable, cancelled, timed out, or exceeded the 8 MiB adapter limit. The request may have consumed quota. No retry was made.' }, true);
    } finally {
      clearTimeout(timer);
      active.delete(id);
      busy = false;
    }
  }

  async function dispatch(message) {
    if (!object(message) || message.jsonrpc !== '2.0' || typeof message.method !== 'string') throw new RpcError(-32600, 'Invalid Request');
    const params = message.params ?? {};
    if (!object(params)) throw new RpcError(-32602, 'Invalid params');
    if (message.method === 'initialize') {
      if (initialized || typeof params.protocolVersion !== 'string' || !object(params.capabilities)
          || typeof params.clientInfo?.name !== 'string' || typeof params.clientInfo?.version !== 'string') throw new RpcError(-32602, 'Invalid initialization');
      initialized = true;
      return { protocolVersion: VERSIONS.includes(params.protocolVersion) ? params.protocolVersion : VERSIONS[0],
        capabilities: { tools: {} }, serverInfo: { name: 'cosmic-ephemeris', version: VERSION }, instructions };
    }
    if (message.method === 'ping') return {};
    if (!ready) throw new RpcError(-32002, 'Initialize the MCP connection first');
    if (message.method === 'tools/list') {
      if (params.cursor) throw new RpcError(-32602, 'No additional tool pages');
      return { tools: [...tools, schemaTool] };
    }
    if (message.method !== 'tools/call') throw new RpcError(-32601, 'Method not found');
    if (!exact(params, ['name', 'arguments', '_meta']) || !object(params.arguments)) throw new RpcError(-32602, 'Invalid tool arguments');
    if (params.name === schemaTool.name) {
      if (!exact(params.arguments, ['operation']) || typeof params.arguments.operation !== 'string') throw new RpcError(-32602, 'Specify an operation');
      const entry = Object.hasOwn(catalog.operations, params.arguments.operation) ? catalog.operations[params.arguments.operation] : null;
      if (!entry) throw new RpcError(-32602, 'Unknown operation');
      const schemas = {};
      function collect(value) {
        if (!object(value) && !Array.isArray(value)) return;
        if (typeof value.$ref === 'string') {
          const name = value.$ref.replace('#/components/schemas/', '');
          if (!Object.hasOwn(schemas, name)) {
            if (!Object.hasOwn(catalog.schemas, name)) throw new RpcError(-32603, 'Missing bundled schema');
            schemas[name] = catalog.schemas[name]; collect(schemas[name]);
          }
        }
        for (const child of Object.values(value)) collect(child);
      }
      collect(entry.requestBody);
      return result({ operation: params.arguments.operation, ...entry, components: { schemas }, metered: false });
    }
    if (!names.has(params.name) || !exact(params.arguments, ['operation', 'input'])) throw new RpcError(-32602, 'Unknown tool or invalid arguments');
    return calculate(params, message.id);
  }

  return {
    async handle(message) {
      const id = typeof message?.id === 'string' || Number.isFinite(message?.id) ? message.id : null;
      // Notifications never initiate metered work and do not receive a response.
      if (object(message) && !Object.hasOwn(message, 'id')) {
        if (message.jsonrpc === '2.0' && message.method === 'notifications/initialized' && initialized) ready = true;
        if (message.jsonrpc === '2.0' && message.method === 'notifications/cancelled') active.get(message.params?.requestId)?.abort();
        return null;
      }
      try {
        if (id === null) throw new RpcError(-32600, 'Invalid Request');
        if (Buffer.byteLength(JSON.stringify(message)) > MAX_INPUT) throw new RpcError(-32600, 'Request exceeds 256 KiB');
        return { jsonrpc: '2.0', id, result: await dispatch(message) };
      } catch (error) {
        return { jsonrpc: '2.0', id, error: { code: error instanceof RpcError ? error.code : -32603,
          message: error instanceof RpcError ? error.message : 'Adapter request failed' } };
      }
    },
    close() { for (const controller of active.values()) controller.abort(); },
  };
}

export function serve(adapter, input = process.stdin, output = process.stdout) {
  let buffer = Buffer.alloc(0);
  let discarding = false;
  const write = message => { if (message !== null) output.write(`${JSON.stringify(message)}\n`); };
  input.on('data', chunk => {
    buffer = Buffer.concat([buffer, Buffer.from(chunk)]);
    let newline;
    while ((newline = buffer.indexOf(10)) !== -1) {
      const line = buffer.subarray(0, newline);
      buffer = buffer.subarray(newline + 1);
      if (discarding) { discarding = false; continue; }
      if (!line.length) continue;
      if (line.length > MAX_INPUT) { write({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Request exceeds 256 KiB' } }); continue; }
      let message;
      try { message = JSON.parse(line.toString('utf8')); }
      catch { write({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }); continue; }
      void adapter.handle(message).then(write);
    }
    if (buffer.length > MAX_INPUT) {
      buffer = Buffer.alloc(0); discarding = true;
      write({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Request exceeds 256 KiB' } });
    }
  });
  input.on('end', () => adapter.close());
  input.on('error', () => adapter.close());
  output.on('error', () => adapter.close());
}

export async function loadCatalog() {
  const catalog = JSON.parse(await readFile(new URL('./catalog.json', import.meta.url), 'utf8'));
  const schemaFiles = ["schemas-1.json","schemas-2.json","schemas-3.json"];
  const chunks = await Promise.all(schemaFiles.map(name => readFile(new URL(name, import.meta.url), 'utf8').then(JSON.parse)));
  return { ...catalog, schemas: Object.assign({}, ...chunks) };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (Number(process.versions.node.split('.')[0]) < 22) throw new Error('Unsupported runtime');
    const catalog = await loadCatalog();
    const adapter = createAdapter({ catalog, apiKey: process.env.CLAUDE_PLUGIN_OPTION_API_KEY ?? '' });
    serve(adapter);
    process.on('SIGTERM', () => { adapter.close(); process.exit(0); });
    process.on('SIGINT', () => { adapter.close(); process.exit(0); });
  } catch {
    process.stderr.write('Cosmic plugin could not start. Use Node.js 22 or newer and reinstall the complete package.\n');
    process.exitCode = 1;
  }
}
