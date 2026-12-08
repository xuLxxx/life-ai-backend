# AI 聊天前端对接文档（SSE）

## 1. 接口概览

| 能力          | 方法与路径                                                     | 说明                                       |
| ------------- | -------------------------------------------------------------- | ------------------------------------------ |
| 创建会话      | `POST /ai/conversations`                                       | 创建独立会话                               |
| 会话列表      | `GET /ai/conversations?limit=20&cursor=...`                    | 游标分页                                   |
| 修改标题      | `PATCH /ai/conversations/:id`                                  | 用户手动修改标题                           |
| 删除会话      | `DELETE /ai/conversations/:id`                                 | 同时删除会话消息                           |
| 最近消息/历史 | `GET /ai/conversations/:id/messages?limit=20&cursor=...`       | 默认返回最近 20 条，`created_at + id` 游标 |
| 增量同步      | `GET /ai/conversations/:id/messages?updatedSince=...&limit=50` | 在线恢复后拉取云端更新消息，支持 `cursor`  |
| 非流式聊天    | `POST /ai/chat`                                                | 返回完整用户消息和 AI 消息                 |
| 流式聊天      | `POST /ai/chat/stream`                                         | `text/event-stream`，逐块返回 AI 内容      |
| 恢复操作      | `POST /ai/operations/resume`                                   | 确认或取消 LangGraph 中断并继续 SSE        |

所有接口均需要：

```http
Authorization: Bearer <access_token>
```

## 2. 为什么流式接口是 POST

浏览器原生 `EventSource` 只能发起 GET，并且无法方便地携带 `Authorization` 请求头。因此 `/ai/chat/stream` 使用 POST，前端应使用 `fetch` + `ReadableStream` 解析 SSE，不使用 `EventSource`。

> DeepSeek 的 Chat Completions 流式响应以 `text/event-stream` 返回消息增量，流结束于 `data: [DONE]`。本服务对 DeepSeek 响应进行归一化，向前端发送稳定的业务事件类型。

## 3. 聊天请求

```json
{
  "conversationId": "550e8400-e29b-41d4-a716-446655440000",
  "content": "帮我分析今天的开支"
}
```

约束：

- `conversationId` 必须属于当前用户。
- 每次只提交当前用户消息，不由客户端提交整段历史。
- 后端只加载目标 `conversationId` 下的消息，保证会话隔离。
- `content` 长度为 1～20,000 字符。

## 4. SSE 事件协议

响应头：

```http
Content-Type: text/event-stream; charset=utf-8
Cache-Control: no-cache, no-transform
Connection: keep-alive
X-Accel-Buffering: no
```

每个 SSE 事件格式为：

```text
event: <event_type>
data: <JSON>

```

结束时发送：

```text
event: done
data: [DONE]

```

### 4.1 `warning`

在调用模型前发送。用于消息数和 token 预警。

```json
{
  "type": "warning",
  "data": {
    "messageCount": 30,
    "tokenCount": 120000,
    "tokenLimit": 1000000,
    "messageCountExceeded": true,
    "tokenLimitApproaching": false,
    "message": "对话已有 30 条消息，建议新建会话，降低成本并避免上下文溢出。"
  }
}
```

前端规则：

- `messageCountExceeded === true`：提示“对话较长，建议新建会话”，按钮提供“新建会话”“继续”。
- `tokenLimitApproaching === true`：优先提示上下文接近 80%，按钮提供“新建会话”“继续”。
- `warning` 只是提示，不强制阻止用户继续。

### 4.2 `user`

当前用户消息已成功写入云端。可使用返回的正式消息 ID 和时间替换本地乐观消息。

```json
{
  "type": "user",
  "data": {
    "id": "用户消息 UUID",
    "conversationId": "会话 UUID",
    "role": "user",
    "content": "帮我分析今天的开支",
    "tokenCount": 18,
    "createdAt": "2026-12-08T08:00:00.000Z",
    "updatedAt": "2026-12-08T08:00:00.000Z"
  }
}
```

### 4.3 `delta`

DeepSeek 产生的新文本片段。前端将 `data` 追加到当前 assistant 临时消息。

```json
{
  "type": "delta",
  "data": "今天的开支"
}
```

注意：`delta.data` 是纯文本增量，不是完整累计内容，不能覆盖旧内容。

### 4.4 `message`

模型流完成且 assistant 消息已写入云端。用该消息替换临时流式消息。

```json
{
  "type": "message",
  "data": {
    "id": "assistant 消息 UUID",
    "conversationId": "会话 UUID",
    "role": "assistant",
    "content": "今天的开支分析如下……",
    "tokenCount": 120,
    "createdAt": "2026-12-08T08:00:02.000Z",
    "updatedAt": "2026-12-08T08:00:02.000Z"
  },
  "title": "今日开支分析"
}
```

- `title` 为 `null` 时表示无需更新会话标题。
- 首条消息会触发一次自动标题生成，更新后前端应刷新会话标题。

### 4.5 `done`

正常结束标记。收到后关闭连接、停止 loading，并将临时消息落为已完成状态。

```json
"[DONE]"
```

### 4.6 `error`

请求、鉴权、模型或持久化失败时发送。连接随后关闭。

```json
{
  "message": "AI 服务暂时不可用，请稍后重试"
}
```

前端收到错误时：

- 停止拼接 `delta`。
- 如果临时 assistant 消息为空，可删除临时节点。
- 如果 `user` 事件已经收到，保留已落库的用户消息，避免重复发送。

### 4.7 `operation`

当模型准备调用非幂等工具（例如新增、修改、删除账单）时，LangChain `humanInTheLoopMiddleware` 会调用 LangGraph `interrupt` 暂停执行。所有消息历史、工具调用和中断状态由 Postgres checkpointer 持久化。

```json
{
  "type": "operation",
  "data": {
    "id": "稳定的 LangGraph interruptId",
    "conversationId": "会话 UUID",
    "tool": "delete_transaction",
    "operationType": "delete_transaction",
    "title": "需要确认操作",
    "description": "此操作会修改数据，需要用户确认",
    "payload": {
      "transactionId": "账单 UUID"
    },
    "status": "pending",
    "allowedDecisions": ["approve", "reject"]
  }
}
```

规则：

- `data.id` 是原生 LangGraph `interruptId`，必须原样保存并回传。
- 收到 `operation` 后，当前 SSE 会以 `done` 结束；这不代表任务失败，表示 Agent 正在等待用户决定。
- 多个待确认操作会分别发送独立 `operation`，不能使用数组下标代替 `id`。
- 前端绝不能自行执行 `payload` 中描述的副作用，只能在用户确认后调用恢复接口。

### 4.8 `operation_result`

确认或取消请求被 LangGraph 接受后首先发送。

```json
{
  "type": "operation_result",
  "data": {
    "id": "稳定的 LangGraph interruptId",
    "conversationId": "会话 UUID",
    "status": "approved"
  }
}
```

`status` 为 `approved` 或 `cancelled`。

### 4.9 确认或取消请求

```http
POST /ai/operations/resume
Authorization: Bearer <access_token>
Content-Type: application/json
```

```json
{
  "conversationId": "会话 UUID",
  "interruptId": "operation.data.id",
  "approve": true
}
```

取消时：

```json
{
  "conversationId": "会话 UUID",
  "interruptId": "operation.data.id",
  "approve": false,
  "message": "用户取消删除，不要重试相同操作。"
}
```

恢复接口仍返回 SSE，后端使用 `Command({ resume: { [interruptId]: decision } })` 从持久化 checkpoint 继续。确认后工具执行；取消后工具不会执行，拒绝原因作为模型反馈。

## 5. 推荐消息顺序

正常顺序：

```text
warning → user → delta* → message → done
```

非幂等操作等待确认：

```text
warning → user → delta* → operation → done
```

确认或取消后的恢复顺序：

```text
operation_result → delta* → [operation | message] → done
```

失败顺序之一：

```text
warning → user → delta* → error
```

## 6. 前端 fetch 示例

```ts
export type AiStreamEvent =
  | { type: "warning"; data: WarningState }
  | { type: "user"; data: ChatMessage }
  | { type: "delta"; data: string }
  | { type: "operation"; data: OperationEvent }
  | { type: "operation_result"; data: OperationResult }
  | { type: "message"; data: ChatMessage; title: string | null };

export async function streamChat(input: {
  conversationId: string;
  content: string;
  accessToken: string;
  onEvent: (event: AiStreamEvent) => void;
  onDone: () => void;
  onError: (message: string) => void;
}) {
  const response = await fetch("/ai/chat/stream", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input.accessToken}`,
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify({
      conversationId: input.conversationId,
      content: input.content,
    }),
  });

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.message ?? `请求失败：${response.status}`);
  }
  if (!response.body) throw new Error("浏览器不支持 SSE 流式响应");

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const blocks = buffer.split("\n\n");
    buffer = blocks.pop() ?? "";
    for (const block of blocks) {
      const lines = block.split("\n");
      const event = lines
        .find((line) => line.startsWith("event:"))
        ?.slice(6)
        .trim();
      const data = lines
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).trimStart())
        .join("\n");

      if (event === "done" || data === "[DONE]") input.onDone();
      else if (event === "error") input.onError(JSON.parse(data).message);
      else if (event && data) input.onEvent(JSON.parse(data));
    }
  }
}
```

## 7. 操作审批前端示例

```ts
async function resumeOperation(input: {
  conversationId: string;
  operation: OperationEvent;
  approve: boolean;
  accessToken: string;
  onEvent: (event: AiStreamEvent) => void;
  message?: string;
}) {
  const response = await fetch("/ai/operations/resume", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input.accessToken}`,
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify({
      conversationId: input.conversationId,
      interruptId: input.operation.id,
      approve: input.approve,
      message: input.message,
    }),
  });

  // 按上一节 fetch + ReadableStream 示例解析 SSE。
  return response;
}
```

收到 `operation` 时应显示操作标题、描述和 `payload`，但在用户点击“确认”前保持操作为 `pending`。用户取消后不要发起重试；若后端产生新的 `operation.id`，将其视为新的独立操作。

## 8. 本地消息管理

推荐本地缓存结构：

```ts
type ChatMessage = {
  id: string;
  conversationId: string;
  role: "user" | "assistant";
  content: string;
  tokenCount: number;
  createdAt: string;
  updatedAt: string;
};
```

页面打开流程：

1. 立即从 IndexedDB/SQLite 读取当前会话最近 20～30 条并渲染。
2. 在线时请求：`GET /ai/conversations/:id/messages?limit=20`。
3. 读取本地最大 `updatedAt`，再后台请求：
   `GET /ai/conversations/:id/messages?updatedSince=<maxUpdatedAt>&limit=50`。
4. 按 `id` 去重；同一 ID 时使用 `updatedAt` 较新的记录覆盖。
5. 如果需要更早消息，继续使用 `nextCursor` 向前分页。
6. 增量同步分页时必须保留服务端返回的 `nextCursor`，不要自行使用本地时间作为下一页游标。

消息列表初始接口返回新到旧顺序；若界面按时间从旧到新展示，需要在渲染前反转数组。增量同步接口按时间从旧到新返回，便于顺序合并。

## 9. 游标说明

`nextCursor` 是不透明的 `base64url` 字符串，前端不要解析、修改或自行生成。下一页请求只需原样回传：

```text
GET /ai/conversations/:id/messages?limit=20&cursor=<nextCursor>
```

服务端内部同时比较 `created_at + id`（增量同步比较 `updated_at + id`），避免相同时间戳导致漏消息。
