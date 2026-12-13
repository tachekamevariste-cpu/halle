import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cancelIssue, confirmIssue, nextStatus, receiveIssue } from "./rules.ts";

describe("achats et réceptions", () => {
  it("confirme un brouillon sans toucher au stock", () => {
    assert.equal(confirmIssue("brouillon"), null);
    assert.equal(confirmIssue("confirmee"), "Seule une commande en brouillon se confirme.");
  });

  it("refuse une réception au-delà du reste", () => {
    assert.equal(receiveIssue("confirmee", 10, 8, 3), "La réception dépasse le reste à recevoir.");
    assert.equal(receiveIssue("confirmee", 10, 8, 2), null);
    assert.equal(receiveIssue("brouillon", 10, 0, 2), "On ne réceptionne qu'une commande confirmée.");
  });

  it("laisse une commande partielle tant qu'une ligne reste ouverte", () => {
    assert.equal(nextStatus([{ ordered: 10, received: 10 }, { ordered: 4, received: 1 }]), "partielle");
    assert.equal(nextStatus([{ ordered: 10, received: 10 }]), "soldee");
  });

  it("refuse d'annuler après une réception", () => {
    assert.equal(cancelIssue("confirmee", 1), "Une commande déjà réceptionnée ne s'annule pas.");
    assert.equal(cancelIssue("confirmee", 0), null);
  });
});
