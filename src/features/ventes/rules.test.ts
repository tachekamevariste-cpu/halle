import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cancelIssue, confirmIssue, deliverIssue, nextStatus } from "./rules.ts";

describe("ventes et livraisons", () => {
  it("confirme sans sortir de stock", () => {
    assert.equal(confirmIssue("brouillon"), null);
    assert.equal(confirmIssue("confirmee"), "Seule une commande en brouillon se confirme.");
  });

  it("refuse une livraison au-delà du reste ou du disponible", () => {
    assert.equal(deliverIssue("confirmee", 10, 8, 5, 3), "La livraison dépasse le reste à livrer.");
    assert.equal(deliverIssue("confirmee", 10, 0, 2, 3), "La livraison dépasse le disponible.");
    assert.equal(deliverIssue("confirmee", 10, 0, 4, 3), null);
    assert.equal(deliverIssue("brouillon", 10, 0, 10, 2), "On ne livre qu'une commande confirmée.");
  });

  it("laisse une commande partielle tant qu'une ligne reste ouverte", () => {
    assert.equal(nextStatus([{ ordered: 10, shipped: 10 }, { ordered: 4, shipped: 1 }]), "partielle");
    assert.equal(nextStatus([{ ordered: 10, shipped: 10 }]), "soldee");
  });

  it("refuse d'annuler après une livraison", () => {
    assert.equal(cancelIssue("confirmee", 1), "Une commande déjà livrée ne s'annule pas.");
    assert.equal(cancelIssue("confirmee", 0), null);
  });
});
