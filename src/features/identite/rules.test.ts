import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createUserRefusal,
  decideCreateUser,
  can,
} from "./permissions.ts";

describe("droits de création de compte", () => {
  it("refuse qu'un magasinier crée un administrateur", () => {
    assert.deepEqual(decideCreateUser("magasinier", "administrateur"), {
      ok: false,
      reason: "forbidden",
    });
    assert.equal(
      createUserRefusal("magasinier", "administrateur"),
      "Un magasinier ne peut pas créer un administrateur.",
    );
    assert.equal(can("magasinier", "users.manage"), false);
    assert.equal(can("magasinier", "users.assign_admin"), false);
  });

  it("laisse un administrateur créer un magasinier ou un autre administrateur", () => {
    assert.deepEqual(decideCreateUser("administrateur", "magasinier"), { ok: true });
    assert.deepEqual(decideCreateUser("administrateur", "administrateur"), { ok: true });
    assert.equal(createUserRefusal("administrateur", "magasinier"), null);
  });

  it("refuse les autres rôles, y compris pour un simple magasinier", () => {
    for (const actor of ["responsable_stock", "acheteur", "vendeur", "direction"] as const) {
      assert.equal(decideCreateUser(actor, "administrateur").ok, false);
      assert.equal(decideCreateUser(actor, "magasinier").ok, false);
    }
    assert.equal(decideCreateUser(null, "magasinier").ok, false);
    assert.equal(decideCreateUser("magasinier", "vendeur").ok, false);
  });
});
