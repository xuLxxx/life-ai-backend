import { z } from "zod";

export const transactionTypeSchema = z.enum(["income", "expense"]);

const amountSchema = z
  .number({ error: "金额必须是数字" })
  .finite()
  .positive("金额必须大于 0")
  .max(999999999999.99, "金额超出允许范围")
  .refine(
    (value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-8,
    "金额最多保留两位小数",
  );

const transactionFields = {
  amount: amountSchema,
  type: transactionTypeSchema,
  category: z.string().trim().min(1, "分类不能为空").max(80),
  note: z.string().trim().max(500).nullable().optional(),
  transactionDate: z.iso.date("记账日期格式必须为 YYYY-MM-DD"),
};

export const createTransactionSchema = z.object(transactionFields);
export type CreateTransactionDto = z.infer<typeof createTransactionSchema>;

export const updateTransactionSchema = z
  .object({
    amount: transactionFields.amount.optional(),
    type: transactionFields.type.optional(),
    category: transactionFields.category.optional(),
    note: transactionFields.note.optional(),
    transactionDate: transactionFields.transactionDate.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, "至少需要修改一个字段");
export type UpdateTransactionDto = z.infer<typeof updateTransactionSchema>;

export const listTransactionsSchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
    type: transactionTypeSchema.optional(),
    category: z.string().trim().min(1).max(80).optional(),
    startDate: z.iso.date().optional(),
    endDate: z.iso.date().optional(),
  })
  .refine(
    (value) =>
      !value.startDate || !value.endDate || value.startDate <= value.endDate,
    "开始日期不能晚于结束日期",
  );
export type ListTransactionsDto = z.infer<typeof listTransactionsSchema>;
