import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  deactivateDefaultRefusal,
  deleteLocationRefusal,
  locationCodeIssue,
  secondWarehouseRefusal,
} from "./rules.ts";

describe("entrepôt unique", () => {
  it("refuse un second entrepôt", () => {
    assert.equal(secondWarehouseRefusal(0), null);
    assert.equal(
      secondWarehouseRefusal(1),
      "Il n'existe qu'un entrepôt. Il ne se crée pas et ne se supprime pas.",
    );
  });

  it("rattache chaque emplacement par un code unique", () => {
    assert.equal(locationCodeIssue("a-01", ["A-01"]), "Cet emplacement existe déjà.");
    assert.equal(locationCodeIssue("A-01", ["A-01"], "a-01"), null);
    assert.equal(locationCodeIssue("B-02", ["PRINCIPAL"]), null);
  });

  it("protège l'emplacement Principal", () => {
    assert.equal(
      deleteLocationRefusal({ isDefault: true, movements: 0 }),
      "L'emplacement Principal ne se supprime pas.",
    );
    assert.equal(deleteLocationRefusal({ isDefault: false, movements: 0 }), null);
    assert.equal(
      deleteLocationRefusal({ isDefault: false, movements: 1 }),
      "Cet emplacement a déjà des mouvements. Désactivez-le au lieu de le supprimer.",
    );
    assert.equal(deactivateDefaultRefusal(true, false), "L'emplacement Principal reste actif.");
    assert.equal(deactivateDefaultRefusal(false, false), null);
  });
});
