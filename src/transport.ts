import { createServer as createHttpServer, type IncomingMessage, type ServerResponse } from "node:http";

import { createMcpHandler } from "@modelcontextprotocol/server";
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import {
  localhostHostValidation,
  localhostOriginValidation,
  toNodeHandler,
} from "@modelcontextprotocol/node";

import { createServer } from "./server.js";

export type TransportKind = "stdio" | "http";

export interface TransportOptions {
  transport: TransportKind;
  host: string;
  port: number;
}

export const HTTP_ENDPOINT_PATH = "/mcp";

const DEFAULT_HTTP_HOST = "127.0.0.1";
const DEFAULT_HTTP_PORT = 3000;

/**
 * Resolves transport options. CLI flags take precedence over environment
 * variables, which take precedence over defaults. stdio stays the default so
 * existing `npx microsandbox-mcp` setups keep working unchanged.
 */
export function resolveTransportOptions(
  argv: readonly string[],
  env: NodeJS.ProcessEnv,
): TransportOptions {
  const flags = parseFlags(argv);

  const transportValue = flags.get("transport") ?? env.MICROSANDBOX_MCP_TRANSPORT ?? "stdio";
  if (transportValue !== "stdio" && transportValue !== "http") {
    throw new Error(`Unsupported transport "${transportValue}". Use "stdio" or "http".`);
  }

  const host = flags.get("host") ?? env.MICROSANDBOX_MCP_HTTP_HOST ?? DEFAULT_HTTP_HOST;

  const portValue = flags.get("port") ?? env.MICROSANDBOX_MCP_HTTP_PORT;
  const port = portValue === undefined ? DEFAULT_HTTP_PORT : Number(portValue);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`Invalid HTTP port "${portValue}".`);
  }

  return { transport: transportValue, host, port };
}

export async function startTransport(options: TransportOptions): Promise<() => Promise<void>> {
  if (options.transport === "stdio") {
    return startStdio();
  }
  return startHttp(options.host, options.port);
}

async function startStdio(): Promise<() => Promise<void>> {
  const server = createServer();
  await server.connect(new StdioServerTransport());
  return async () => {
    await server.close();
  };
}

async function startHttp(host: string, port: number): Promise<() => Promise<void>> {
  const onerror = (error: Error) => {
    console.error(`[microsandbox-mcp] ${error.message}`);
  };

  // Stateless: a fresh server per request from the same factory. The 2026-07-28
  // revision is served natively; 2025-era clients are served statelessly.
  const handler = createMcpHandler(() => createServer(), { onerror });
  const handleMcp = toNodeHandler(handler, { onerror });

  // DNS-rebinding and cross-origin protection: only localhost names are accepted.
  const validateHost = localhostHostValidation();
  const validateOrigin = localhostOriginValidation();

  const httpServer = createHttpServer((req: IncomingMessage, res: ServerResponse) => {
    if (!validateHost(req, res)) return;
    if (!validateOrigin(req, res)) return;

    const pathname = new URL(req.url ?? "/", "http://localhost").pathname;
    if (pathname !== HTTP_ENDPOINT_PATH) {
      res.writeHead(404, { "content-type": "text/plain" }).end("Not found");
      return;
    }

    void handleMcp(req, res);
  });

  await new Promise<void>((resolve, reject) => {
    httpServer.once("error", reject);
    httpServer.listen(port, host, () => {
      httpServer.off("error", reject);
      resolve();
    });
  });

  const address = httpServer.address();
  const boundPort = typeof address === "object" && address ? address.port : port;
  console.error(`[microsandbox-mcp] HTTP transport listening on http://${host}:${boundPort}${HTTP_ENDPOINT_PATH}`);

  return async () => {
    await handler.close();
    await new Promise<void>((resolve, reject) => {
      httpServer.close((error) => (error ? reject(error) : resolve()));
    });
  };
}

function parseFlags(argv: readonly string[]): Map<string, string> {
  const flags = new Map<string, string>();
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith("--")) continue;

    const eq = arg.indexOf("=");
    if (eq !== -1) {
      flags.set(arg.slice(2, eq), arg.slice(eq + 1));
      continue;
    }

    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) {
      throw new Error(`Missing value for ${arg}.`);
    }
    flags.set(arg.slice(2), next);
    i++;
  }
  return flags;
}
