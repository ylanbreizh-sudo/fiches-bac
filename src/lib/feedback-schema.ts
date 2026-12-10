import { z } from "zod";

export const feedbackSchema = z.object({
  kind: z.enum(["problem", "suggestion"]),
  message: z.string().trim().min(10, "Écris au moins 10 caractères.").max(3000, "Le message est trop long."),
  email: z.union([z.literal(""), z.email().max(254)]),
  pagePath: z.string().max(500).regex(/^\/(?!\/)/),
  website: z.string().max(200).default(""),
});
export type FeedbackInput = z.input<typeof feedbackSchema>;
