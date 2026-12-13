import { z } from "zod";

export const createLocationSchema = z.object({
  code: z.string().trim().min(1, "Indiquez un code.").max(40),
  name: z.string().trim().min(1, "Indiquez un nom.").max(80, "80 caractères maximum."),
});

export const updateLocationSchema = z.object({
  id: z.string().trim().min(1),
  code: z.string().trim().min(1, "Indiquez un code.").max(40),
  name: z.string().trim().min(1, "Indiquez un nom.").max(80, "80 caractères maximum."),
  active: z.boolean(),
});

export type CreateLocationInput = z.infer<typeof createLocationSchema>;
export type UpdateLocationInput = z.infer<typeof updateLocationSchema>;
