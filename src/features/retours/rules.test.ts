import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { returnIssue, returnable } from "./rules.ts";

describe("retours", () => {
  it("laisse le document d'origine intact et calcule le reste retournable", () => {
    assert.equal(returnable(10, 0), 10);
    assert.equal(returnable(10, 4), 6);
    assert.equal(returnable(10, 10), 0);
  });

  it("refuse un retour client au-delà du livré", () => {
    assert.equal(returnIssue("client", 6, 0, 7), "Le retour dépasse la quantité encore retournable de la livraison.");
    assert.equal(returnIssue("client", 6, 0, 6), null);
  });

  it("refuse un retour fournisseur au-delà du reçu ou du disponible", () => {
    assert.equal(
      returnIssue("fournisseur", 4, 10, 5),
      "Le retour dépasse la quantité encore retournable de la réception.",
    );
    assert.equal(returnIssue("fournisseur", 8, 3, 4), "Le retour fournisseur dépasse le disponible.");
    assert.equal(returnIssue("fournisseur", 8, 5, 4), null);
  });
});
