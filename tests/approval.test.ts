import assert from "node:assert/strict"
import test from "node:test"
import { classifyAlisCommand } from "../src/index.ts"

test("default approval only covers documentation and version lookups", () => {
  for (const s of ["docs", "docs skills", "help packages install", "--help", "--version", "version"]) {
    assert.equal(classifyAlisCommand("alis " + s, {}), "allow", s)
  }
  for (const s of ["", "build", "deploy", "docs --output file", "version --verbose", "skills list"]) {
    assert.equal(classifyAlisCommand("alis " + s, {}), "defer", s)
  }
})

test("custom permissions replace defaults and retain explicit approval", () => {
  const env = { ALIS_ALLOWED_SUBCMDS: "build environment deploy blocks" }
  assert.equal(classifyAlisCommand("alis build org.product.svc.v1", env), "allow")
  for (const s of ["docs", "deploy --confirm-production", "environment variables",
    "environment unset", "blocks uninstall example", "build --approve", "build --force"]) {
    assert.equal(classifyAlisCommand("alis " + s, env), "defer", s)
  }
})

test("the permission hook respects host decisions and requires command metadata", async () => {
  const { AlisBuildPlugin } = await import("../src/index.ts")
  const old = process.env
  try {
    // No real catalog sync, CLI credentials or machine policy in this test.
    process.env = { PATH: "", ALIS_PRIMER: "off" }
    const hooks = await AlisBuildPlugin({} as any)
    const ask = hooks["permission.ask"]!
    const input = { type: "bash", metadata: { command: "alis docs" } }
    const denied = { status: "deny" as const }
    await ask(input as any, denied)
    assert.equal(denied.status, "deny")
    const output = { status: "ask" as const }
    await ask({ type: "bash", title: "alis docs" } as any, output)
    assert.equal(output.status, "ask")
    await ask(input as any, output)
    assert.equal(output.status, "allow")
  } finally {
    process.env = old
  }
})
