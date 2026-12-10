import { McpServer } from "@modelcontextprotocol/server";

import { registerResources } from "./resources.js";
import { registerSandboxTools } from "./tools/sandbox.js";
import { registerExecTools } from "./tools/exec.js";
import { registerFilesystemTools } from "./tools/filesystem.js";
import { registerImageTools } from "./tools/image.js";
import { registerLogTools } from "./tools/logs.js";
import { registerVolumeTools } from "./tools/volume.js";
import { registerMetricsTools } from "./tools/metrics.js";
import { registerRuntimeTools } from "./tools/runtime.js";
import { registerSnapshotTools } from "./tools/snapshot.js";
import { registerSshTools } from "./tools/ssh.js";

export const SERVER_VERSION = "0.8.4";

/**
 * Builds a fully registered MCP server. Shared by all transports: the stdio
 * transport calls it once, the HTTP transport calls it per request.
 */
export function createServer(): McpServer {
  const server = new McpServer({
    name: "microsandbox",
    version: SERVER_VERSION,
  });

  registerResources(server);
  registerRuntimeTools(server);
  registerSandboxTools(server);
  registerExecTools(server);
  registerLogTools(server);
  registerFilesystemTools(server);
  registerVolumeTools(server);
  registerMetricsTools(server);
  registerImageTools(server);
  registerSnapshotTools(server);
  registerSshTools(server);

  return server;
}
