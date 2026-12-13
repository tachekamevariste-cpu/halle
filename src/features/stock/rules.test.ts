import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  insufficientStock,
  motifIssue,
  quantityIssue,
  secondOutflowRefused,
  signedDelta,
  transferIssue,
} from "./rules.ts";

describe("moteur de stock", () => {
  it("refuse une sortie au-dessus du disponible", () => {
    assert.equal(insufficientStock(2, 2), null);
    assert.equal(insufficientStock(2, 2.1), "La sortie dépasse le disponible.");
  });

  it("signe la consommation et l'entrée de support fini dans des sens opposés", () => {
    assert.equal(signedDelta("consommation_atelier", 3), -3);
    assert.equal(signedDelta("entree_support_fini", 3), 3);
  });

  it("refuse le second débit si le stock ne suffit qu'une fois", () => {
    assert.equal(secondOutflowRefused(5, 5, 1), true);
    assert.equal(secondOutflowRefused(5, 2, 2), false);
  });

  it("exige un motif pour un ajustement", () => {
    assert.equal(motifIssue("ajustement_sortant", "  "), "Un ajustement exige un motif.");
    assert.equal(motifIssue("reception", ""), null);
  });

  it("refuse une quantité nulle et un transfert sur le même emplacement", () => {
    assert.equal(quantityIssue(0), "La quantité doit être supérieure à zéro.");
    assert.equal(transferIssue("a", "a"), "Un transfert relie deux emplacements différents.");
  });
});
