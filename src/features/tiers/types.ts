export const PARTY_KINDS = ["fournisseur", "client"] as const;

export type PartyKind = (typeof PARTY_KINDS)[number];

export type Party = {
  id: string;
  kind: PartyKind;
  name: string;
  email: string;
  phone: string;
  city: string;
  active: boolean;
};

export type PartyDraft = {
  name: string;
  email: string;
  phone: string;
  city: string;
  active: boolean;
};

export type PartyResult<T> = { ok: true; data: T } | { ok: false; message: string };
