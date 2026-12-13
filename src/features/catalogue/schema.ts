import { z } from "zod";
import { UNIT_IDS } from "@/features/catalogue/types";

export const articleSchema = z.object({
  reference: z.string().trim().min(1, "Indiquez une référence.").max(40),
  name: z.string().trim().min(1, "Indiquez une désignation.").max(120, "120 caractères maximum."),
  unit: z.enum(UNIT_IDS),
  threshold: z.number().finite().min(0, "Le seuil ne peut pas être négatif.").max(1_000_000_000),
  active: z.boolean(),
  categoryId: z.string().trim().min(1).nullable(),
});

export const categorySchema = z.object({
  name: z.string().trim().min(1, "Indiquez un nom.").max(80, "80 caractères maximum."),
});

export type ArticleInput = z.infer<typeof articleSchema>;
export type CategoryInput = z.infer<typeof categorySchema>;
