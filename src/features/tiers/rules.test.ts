import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { can } from "../identite/permissions.ts";
import {
  deletePartyRefusal,
  partiesStayDistinct,
  partyNameIssue,
  phoneIssue,
} from "./rules.ts";

describe("fournisseurs et clients", () => {
  it("garde deux fiches distinctes, même avec le même nom", () => {
    assert.equal(partiesStayDistinct("fournisseur", "client"), true);
    assert.equal(partiesStayDistinct("client", "client"), false);
    assert.equal(partyNameIssue("ACME", []), null);
    assert.equal(partyNameIssue(" acme ", ["ACME"]), "Ce nom est déjà utilisé.");
    assert.equal(partyNameIssue("ACME", ["ACME"], "acme"), null);
  });

  it("refuse un téléphone illisible et une suppression qui a déjà des commandes", () => {
    assert.equal(phoneIssue(""), null);
    assert.equal(phoneIssue("06 12 34 56 78"), null);
    assert.equal(phoneIssue("appel"), "Le téléphone n'est pas lisible.");
    assert.equal(
      deletePartyRefusal(1, "fournisseur"),
      "Ce fournisseur a déjà des commandes. Désactivez-le au lieu de le supprimer.",
    );
    assert.equal(deletePartyRefusal(0, "client"), null);
  });

  it("laisse l'acheteur tenir les fournisseurs, pas les clients", () => {
    assert.equal(can("acheteur", "purchases.write"), true);
    assert.equal(can("acheteur", "sales.write"), false);
    assert.equal(can("vendeur", "sales.write"), true);
    assert.equal(can("vendeur", "purchases.write"), false);
    assert.equal(can("magasinier", "purchases.write"), false);
    assert.equal(can("magasinier", "stock.read"), true);
  });
});
