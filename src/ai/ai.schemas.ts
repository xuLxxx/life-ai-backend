import { z } from "zod";

const cursorSchema = z.string().min(1).max(512);

export const createConversationSchema = z.object({
  title: z.string().trim().min(1).max(80).optional(),
});
export type CreateConversationDto = z.infer<typeof createConversationSchema>;

export const updateConversationSchema = z.object({
  title: z.string().trim().min(1).max(80),
});
export type UpdateConversationDto = z.infer<typeof updateConversationSchema>;

export const listConversationsSchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: cursorSchema.optional(),
});
export type ListConversationsDto = z.infer<typeof listConversationsSchema>;

export const listMessagesSchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: cursorSchema.optional(),
  updatedSince: z.iso.datetime({ offset: true }).optional(),
});
export type ListMessagesDto = z.infer<typeof listMessagesSchema>;

export const chatSchema = z.object({
  conversationId: z.uuid(),
  content: z.string().trim().min(1).max(20_000),
});
export type ChatDto = z.infer<typeof chatSchema>;

export const resumeOperationSchema = z.object({
  conversationId: z.uuid(),
  interruptId: z.string().min(1).max(200),
  approve: z.boolean(),
  message: z.string().trim().max(2000).optional(),
});
export type ResumeOperationDto = z.infer<typeof resumeOperationSchema>;
