import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isAlert } from "../alertes/rules.ts";
import { adjustmentOf, gap } from "../inventaires/rules.ts";
import { returnIssue, returnable } from "../retours/rules.ts";
import { freeMovementIssue, insufficientStock, signedDelta } from "../stock/rules.ts";

describe("parcours de la rame au flyer", () => {
  it("enchaîne réception, consommation, support fini, livraison et retour", () => {
    let paper = 0;
    let flyers = 0;
    const received = 10;
    paper += signedDelta("reception", received);
    assert.equal(paper, 10);

    const consumed = 4;
    assert.equal(insufficientStock(paper, consumed), null);
    paper += signedDelta("consommation_atelier", consumed);
    assert.equal(paper, 6);
    assert.equal(flyers, 0);

    flyers += signedDelta("entree_support_fini", 100);
    assert.equal(flyers, 100);
    assert.equal(paper, 6);

    const ordered = 30;
    assert.equal(flyers, 100);
    assert.equal(insufficientStock(flyers, ordered), null);
    const delivered = ordered;
    flyers += signedDelta("sortie_vente", delivered);
    assert.equal(flyers, 70);
    assert.equal(insufficientStock(flyers, 80), "La sortie dépasse le disponible.");

    const alreadyReturned = 0;
    assert.equal(returnable(delivered, alreadyReturned), 30);
    assert.equal(returnIssue("client", returnable(delivered, 0), flyers, 10), null);
    flyers += signedDelta("retour_client", 10);
    assert.equal(delivered, 30);
    assert.equal(returnable(delivered, 10), 20);
    assert.equal(flyers, 80);

    assert.equal(returnIssue("fournisseur", returnable(received, 0), paper, 2), null);
    paper += signedDelta("retour_fournisseur", 2);
    assert.equal(received, 10);
    assert.equal(paper, 4);
  });

  it("n'ajuste que l'écart et alerte sous le seuil", () => {
    const theoretical = 4;
    const counted = 3;
    assert.equal(gap(theoretical, counted), -1);
    assert.equal(adjustmentOf(-1), "ajustement_sortant");
    const paper = theoretical + gap(theoretical, counted);
    assert.equal(isAlert(5, paper), true);
    assert.equal(isAlert(5, 6), false);
  });

  it("refuse de saisir une livraison ou une réception hors de son bon", () => {
    assert.equal(freeMovementIssue("sortie_vente"), "Une livraison se saisit sur le bon de livraison.");
    assert.equal(freeMovementIssue("reception"), "Une réception se saisit sur le bon de réception.");
    assert.equal(freeMovementIssue("retour_client"), "Un retour se saisit sur le bon de retour.");
    assert.equal(freeMovementIssue("consommation_atelier"), null);
    assert.equal(freeMovementIssue("entree_support_fini"), null);
  });
});
