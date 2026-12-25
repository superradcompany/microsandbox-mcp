import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { resetServerConfigForTests } from "../dist/config.js";
import { PolicyError, assertHostPathAllowed } from "../dist/utils/policy.js";

test("host path allowlist accepts paths under configured roots", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "microsandbox-mcp-policy-"));
  const child = path.join(root, "child.txt");
  fs.writeFileSync(child, "ok");

  process.env.MICROSANDBOX_MCP_HOST_PATHS = fs.realpathSync.native(root);
  process.env.MICROSANDBOX_MCP_HOST_PATH_POLICY = "allowlist";
  resetServerConfigForTests();

  assert.equal(assertHostPathAllowed(child), fs.realpathSync.native(child));
});

test("host path allowlist splits multiple roots with the platform path delimiter", (t) => {
  const first = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), "microsandbox-mcp-policy-first-")));
  const second = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), "microsandbox-mcp-policy-second-")));
  t.after(() => {
    fs.rmSync(first, { recursive: true, force: true });
    fs.rmSync(second, { recursive: true, force: true });
  });
  const firstChild = path.join(first, "first.txt");
  const secondChild = path.join(second, "second.txt");
  fs.writeFileSync(firstChild, "ok");
  fs.writeFileSync(secondChild, "ok");

  process.env.MICROSANDBOX_MCP_HOST_PATHS = [first, second].join(path.delimiter);
  process.env.MICROSANDBOX_MCP_HOST_PATH_POLICY = "allowlist";
  resetServerConfigForTests();

  assert.equal(assertHostPathAllowed(firstChild), fs.realpathSync.native(firstChild));
  assert.equal(assertHostPathAllowed(secondChild), fs.realpathSync.native(secondChild));
});

test("host path allowlist rejects paths outside configured roots", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "microsandbox-mcp-policy-"));
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), "microsandbox-mcp-outside-"));

  process.env.MICROSANDBOX_MCP_HOST_PATHS = fs.realpathSync.native(root);
  process.env.MICROSANDBOX_MCP_HOST_PATH_POLICY = "allowlist";
  resetServerConfigForTests();

  assert.throws(() => assertHostPathAllowed(outside), PolicyError);
});
