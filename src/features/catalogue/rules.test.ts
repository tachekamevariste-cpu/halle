import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { can } from "../identite/permissions.ts";
import {
  articleDeleteRefusal,
  documentOnInactiveArticle,
  nameClash,
  referenceClash,
  referenceIssue,
  thresholdIssue,
} from "./rules.ts";

describe("référentiel articles", () => {
  it("refuse deux articles avec la même référence", () => {
    assert.equal(referenceClash(["vis-4"], " VIS-4 "), true);
    assert.equal(referenceClash(["vis-4"], "vis-4", "VIS-4"), false);
    assert.equal(referenceIssue("VIS-4", ["vis-4"]), "Cette référence existe déjà.");
    assert.equal(referenceIssue("ECROU", ["vis-4"]), null);
  });

  it("refuse une référence vide ou un seuil négatif", () => {
    assert.equal(referenceIssue("   ", []), "Indiquez une référence.");
    assert.equal(thresholdIssue(-1), "Le seuil ne peut pas être négatif.");
    assert.equal(thresholdIssue(2), null);
  });

  it("refuse de supprimer un article qui a déjà bougé", () => {
    assert.equal(
      articleDeleteRefusal(2),
      "Cet article a déjà des mouvements. Désactivez-le au lieu de le supprimer.",
    );
    assert.equal(articleDeleteRefusal(0), null);
  });

  it("refuse un nouveau document sur un article inactif", () => {
    assert.equal(
      documentOnInactiveArticle(false),
      "Un article inactif n'accepte plus de nouveau document.",
    );
    assert.equal(documentOnInactiveArticle(true), null);
  });

  it("refuse deux catégories du même nom", () => {
    assert.equal(nameClash(["Quincaillerie"], " quincaillerie "), true);
    assert.equal(nameClash(["Quincaillerie"], "Quincaillerie", "quincaillerie"), false);
  });

  it("laisse le magasinier lire, pas modifier le référentiel", () => {
    assert.equal(can("magasinier", "stock.read"), true);
    assert.equal(can("magasinier", "catalogue.write"), false);
    assert.equal(can("responsable_stock", "catalogue.write"), true);
    assert.equal(can("direction", "catalogue.write"), false);
  });
});
