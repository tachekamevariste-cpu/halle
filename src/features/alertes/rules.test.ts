import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isAlert, shortage } from "./rules.ts";

describe("alertes de seuil", () => {
  it("alerte au seuil et en dessous", () => {
    assert.equal(isAlert(10, 10), true);
    assert.equal(isAlert(10, 4), true);
    assert.equal(isAlert(10, 10.1), false);
  });

  it("ignore un seuil nul", () => {
    assert.equal(isAlert(0, 0), false);
    assert.equal(isAlert(0, 3), false);
  });

  it("mesure le manque", () => {
    assert.equal(shortage(10, 4), 6);
    assert.equal(shortage(10, 12), 0);
  });
});
