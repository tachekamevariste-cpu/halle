import { z } from "zod";
import { MOVEMENT_KINDS } from "@/features/stock/rules";

export const movementSchema = z.object({
  kind: z.enum(MOVEMENT_KINDS),
  articleId: z.string().min(1),
  locationId: z.string().min(1),
  destinationId: z.string().optional(),
  qty: z.number(),
  motif: z.string().optional(),
});
