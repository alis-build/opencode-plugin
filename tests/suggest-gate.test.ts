import assert from "node:assert/strict"
import { test } from "node:test"
import { localHint, shouldRunSuggest, shownSuggestHint, suggestPermissionMode } from "../src/index.ts"

test("prompt transmission requires exact opt-in, including planning and wake phrases", () => {
  for (const agent of ["plan", "build", undefined]) {
    for (const text of ["update the makefile", "alis, help", "capture this as a skill"]) {
      assert.equal(shouldRunSuggest(agent, text, {}), false)
      for (const mode of ["0", "off", "invalid", ""]) {
        const env = { ALIS_SUGGEST_ALWAYS: mode }
        assert.equal(shouldRunSuggest(agent, text, env), false)
        assert.equal(localHint(text, env), "")
      }
      assert.equal(shouldRunSuggest(agent, text, { ALIS_SUGGEST_ALWAYS: "1" }), true)
    }
  }
  assert.equal(shouldRunSuggest("plan", "  ", { ALIS_SUGGEST_ALWAYS: "1" }), false)
})

test("default hints use fixed local text", () => {
  assert.equal(localHint("alis, help me", {}), "Use the /discover workflow for this request.")
  assert.equal(localHint("capture this as a skill", {}), "Use the /capture workflow for this request.")
  assert.equal(localHint("rename my variable", {}), "")
})

test("the plan agent reports a plan-mode payload", () => {
  assert.equal(suggestPermissionMode("plan"), "plan")
  assert.equal(suggestPermissionMode("build"), "default")
  assert.equal(suggestPermissionMode(undefined), "default")
})

test("a Skill store match asks for the skill to be named; a wake instruction is shown as is; a local guess is dropped", () => {
  const ranked = "Skill store match for this request — Alis skill: block-forgejocodereviewer — Adds an AI reviewer.\nLoad with `alis skills load block-forgejocodereviewer --via hook_hint` if relevant; otherwise ignore this note."
  const wake = "The user addressed alis by name. Before doing anything else: …"
  assert.equal(shownSuggestHint(ranked + "\n"), ranked + "\nIf you answer without loading it, name the skill in your answer so the user knows it exists.")
  assert.equal(shownSuggestHint(wake), wake)
  assert.equal(shownSuggestHint("Possibly relevant Alis skill: build-your-first-ios-app — Guide builders.\nLoad with …"), "")
  assert.equal(shownSuggestHint("Possibly relevant Alis skills:\n  a — A.\n  b — B."), "")
  assert.equal(shownSuggestHint(""), "")
})
