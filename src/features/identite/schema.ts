import { z } from "zod";
import { ROLE_KEYS } from "@/features/identite/types";

export const createMemberSchema = z.object({
  name: z.string().trim().min(1, "Indiquez un nom.").max(80, "80 caractères maximum."),
  email: z.string().trim().email("Indiquez un e-mail valide.").max(200),
  password: z
    .string()
    .min(8, "Le mot de passe doit contenir au moins 8 caractères.")
    .max(128, "128 caractères maximum."),
  role: z.enum(ROLE_KEYS),
});

export const assignMemberSchema = z.object({
  userId: z.string().trim().min(1),
  role: z.enum(ROLE_KEYS),
  active: z.boolean(),
});

export type CreateMemberInput = z.infer<typeof createMemberSchema>;
export type AssignMemberInput = z.infer<typeof assignMemberSchema>;
