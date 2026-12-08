import { z } from "zod";

export const chatSchema = z.object({
  threadId: z.uuid().optional(),
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(20_000),
      }),
    )
    .min(1)
    .max(50),
});
export type ChatDto = z.infer<typeof chatSchema>;
