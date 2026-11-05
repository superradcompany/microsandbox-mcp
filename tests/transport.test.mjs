import assert from "node:assert/strict";
import test from "node:test";

import { resolveTransportOptions } from "../dist/transport.js";

test("defaults to stdio on localhost port 3000", () => {
  assert.deepEqual(resolveTransportOptions([], {}), {
    transport: "stdio",
    host: "127.0.0.1",
    port: 3000,
  });
});

test("environment variables select the HTTP transport", () => {
  assert.deepEqual(
    resolveTransportOptions([], {
      MICROSANDBOX_MCP_TRANSPORT: "http",
      MICROSANDBOX_MCP_HTTP_HOST: "localhost",
      MICROSANDBOX_MCP_HTTP_PORT: "8080",
    }),
    { transport: "http", host: "localhost", port: 8080 },
  );
});

test("CLI flags take precedence over environment variables", () => {
  assert.deepEqual(
    resolveTransportOptions(["--transport", "http", "--port=9000"], {
      MICROSANDBOX_MCP_TRANSPORT: "stdio",
      MICROSANDBOX_MCP_HTTP_PORT: "8080",
    }),
    { transport: "http", host: "127.0.0.1", port: 9000 },
  );
});

test("rejects unknown transports", () => {
  assert.throws(() => resolveTransportOptions(["--transport", "sse"], {}), /Unsupported transport/);
});

test("rejects invalid ports", () => {
  assert.throws(() => resolveTransportOptions(["--transport", "http", "--port", "abc"], {}), /Invalid HTTP port/);
  assert.throws(() => resolveTransportOptions(["--port", "70000"], {}), /Invalid HTTP port/);
});

test("rejects flags without a value", () => {
  assert.throws(() => resolveTransportOptions(["--transport"], {}), /Missing value/);
});
