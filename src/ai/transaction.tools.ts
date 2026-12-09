import type { ToolRuntime } from "@langchain/core/tools";
import { tool } from "langchain";
import { z } from "zod";
import type { SupabaseUser } from "../supabase/supabase-auth.js";
import {
  createTransactionSchema,
  listTransactionsSchema,
  transactionTypeSchema,
} from "../transactions/transactions.schemas.js";
import type { TransactionsService } from "../transactions/transactions.service.js";

export const aiToolContextSchema = z.object({
  user: z.custom<SupabaseUser>(),
  token: z.string().min(1),
});

type AiToolContext = z.infer<typeof aiToolContextSchema>;
type TransactionToolRuntime = ToolRuntime<unknown, AiToolContext>;

const uuidSchema = z.uuid().describe("记账记录 ID");
const optionalDateSchema = z.iso.date("日期格式必须为 YYYY-MM-DD").optional();

const summarySchema = z
  .object({
    period: z
      .enum(["today", "this_week", "this_month", "last_month", "custom"])
      .optional()
      .describe("快速时间范围；自然语言中的今天、本周、本月、上月优先使用"),
    startDate: optionalDateSchema.describe("自定义开始日期，包含当天"),
    endDate: optionalDateSchema.describe("自定义结束日期，包含当天"),
    type: transactionTypeSchema
      .optional()
      .describe("income 表示收入，expense 表示支出"),
    category: z.string().trim().min(1).max(80).optional(),
  })
  .refine(
    ({ startDate, endDate }) => !startDate || !endDate || startDate <= endDate,
    "开始日期不能晚于结束日期",
  );

const updateSchema = z
  .object({
    id: uuidSchema,
    amount: createTransactionSchema.shape.amount.optional(),
    type: transactionTypeSchema.optional(),
    category: z.string().trim().min(1).max(80).optional(),
    note: z.string().trim().max(500).nullable().optional(),
    transactionDate: optionalDateSchema,
  })
  .refine(({ id: _id, ...changes }) => Object.keys(changes).length > 0, {
    message: "至少需要修改一个字段",
  });

export function createTransactionTools(transactions: TransactionsService) {
  const listTransactions = tool(
    async (input, runtime: TransactionToolRuntime) => {
      const { user, token } = runtime.context;
      return JSON.stringify(
        await transactions.list(user, token, input),
        null,
        2,
      );
    },
    {
      name: "list_transactions",
      description:
        "分页查询当前用户的记账明细。适合查看最近记录、某分类、某类型或指定日期范围；不用于计算大范围总额。",
      schema: listTransactionsSchema,
    },
  );

  const getTransactionSummary = tool(
    async (input, runtime: TransactionToolRuntime) => {
      const { user, token } = runtime.context;
      const dateRange = resolveDateRange(input.period, new Date());
      const startDate = input.startDate ?? dateRange.startDate;
      const endDate = input.endDate ?? dateRange.endDate;
      const summary = await transactions.summarize(user, token, {
        type: input.type,
        category: input.category,
        startDate,
        endDate,
      });
      return JSON.stringify({ ...summary, startDate, endDate }, null, 2);
    },
    {
      name: "get_transaction_summary",
      description:
        "统计当前用户在指定时间范围内的收入、支出、净额、记录数和分类汇总。回答本月开支、某月餐饮支出等总额问题时优先使用。",
      schema: summarySchema,
    },
  );

  const getTransaction = tool(
    async ({ id }, runtime: TransactionToolRuntime) => {
      const { user, token } = runtime.context;
      return JSON.stringify(await transactions.get(user, token, id), null, 2);
    },
    {
      name: "get_transaction",
      description: "按 ID 查询当前用户的一条记账记录。",
      schema: z.object({ id: uuidSchema }),
    },
  );

  const createTransaction = tool(
    async (input, runtime: TransactionToolRuntime) => {
      const { user, token } = runtime.context;
      return JSON.stringify(
        await transactions.create(user, token, {
          ...input,
          transactionDate: input.transactionDate ?? todayIso(new Date()),
        }),
        null,
        2,
      );
    },
    {
      name: "create_transaction",
      description:
        "创建一条记账记录。必须从用户语句提取金额、收入或支出类型、分类；备注和日期缺省时可省略。该操作会先等待用户确认。",
      schema: createTransactionSchema.extend({
        transactionDate: optionalDateSchema.describe(
          "记账日期；用户未指定时默认为今天",
        ),
      }),
    },
  );

  const updateTransaction = tool(
    async ({ id, ...changes }, runtime: TransactionToolRuntime) => {
      const { user, token } = runtime.context;
      return JSON.stringify(
        await transactions.update(user, token, id, changes),
        null,
        2,
      );
    },
    {
      name: "update_transaction",
      description:
        "修改当前用户的一条记账记录。只有用户明确指定记录并提出修改时调用，该操作会先等待用户确认。",
      schema: updateSchema,
    },
  );

  const deleteTransaction = tool(
    async ({ id }, runtime: TransactionToolRuntime) => {
      const { user, token } = runtime.context;
      return JSON.stringify(await transactions.remove(user, token, id));
    },
    {
      name: "delete_transaction",
      description:
        "删除当前用户的一条记账记录。只有用户明确要求删除时调用，该操作会先等待用户确认。",
      schema: z.object({ id: uuidSchema }),
    },
  );

  return [
    listTransactions,
    getTransactionSummary,
    getTransaction,
    createTransaction,
    updateTransaction,
    deleteTransaction,
  ];
}

function resolveDateRange(
  period: z.infer<typeof summarySchema>["period"],
  now: Date,
) {
  const today = todayIso(now);
  if (period === "today") return { startDate: today, endDate: today };
  if (period === "this_week") {
    const monday = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );
    const weekday = monday.getUTCDay() || 7;
    monday.setUTCDate(monday.getUTCDate() - weekday + 1);
    return { startDate: todayIso(monday), endDate: today };
  }
  if (period === "this_month") {
    return {
      startDate: todayIso(
        new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)),
      ),
      endDate: today,
    };
  }
  if (period === "last_month") {
    const start = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1),
    );
    const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0));
    return { startDate: todayIso(start), endDate: todayIso(end) };
  }
  return { startDate: undefined, endDate: undefined };
}

function todayIso(date: Date) {
  return date.toISOString().slice(0, 10);
}
