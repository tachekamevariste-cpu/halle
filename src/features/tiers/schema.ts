import { z } from "zod";

const email = z
  .string()
  .trim()
  .max(200)
  .refine((value) => value === "" || z.email().safeParse(value).success, "Indiquez un e-mail valide.");

export const partySchema = z.object({
  name: z.string().trim().min(1, "Indiquez un nom.").max(120, "120 caractères maximum."),
  email,
  phone: z.string().trim().max(40, "40 caractères maximum."),
  city: z.string().trim().max(80, "80 caractères maximum."),
  active: z.boolean(),
});

export type PartyInput = z.infer<typeof partySchema>;
