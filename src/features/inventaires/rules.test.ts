import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { adjustmentOf, countIssue, gap, motifIssue, staleIssue } from "./rules.ts";

describe("inventaire", () => {
  it("ne crée un ajustement que pour l'écart", () => {
    assert.equal(gap(10, 10), 0);
    assert.equal(adjustmentOf(0), "aucun");
    assert.equal(gap(10, 8), -2);
    assert.equal(adjustmentOf(-2), "ajustement_sortant");
    assert.equal(adjustmentOf(3), "ajustement_entrant");
  });

  it("refuse un compté négatif et un motif vide", () => {
    assert.equal(countIssue(-1), "Le compté ne peut pas être négatif.");
    assert.equal(countIssue(0), null);
    assert.equal(motifIssue("  "), "Un inventaire validé exige un motif.");
    assert.equal(motifIssue("casse"), null);
  });

  it("refuse de valider si le théorique a changé", () => {
    assert.equal(staleIssue(10, 12), "Le stock a bougé depuis le début du comptage. Rouvrez l'inventaire.");
    assert.equal(staleIssue(10, 10), null);
  });
});
