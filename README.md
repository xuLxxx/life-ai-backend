<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Project setup

```bash
$ npm install
```

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ npm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Observability

In production applications, observability is essential for understanding how your system behaves, detecting issues early, and maintaining reliable performance.

[NestJS Observe](https://observe.nestjs.com) automatically instruments your NestJS application, giving you deep visibility into your system with minimal setup:

- **Distributed tracing:** Follow requests across services and understand how they flow through your system.
- **Waterfall analysis:** Visualize request execution and identify slow operations, bottlenecks, and unexpected delays.
- **Performance analysis:** Analyze application performance in real time and quickly pinpoint areas that need optimization.
- **Metrics:** Track key application and infrastructure metrics to understand system health and performance trends.
- **Logging:** Centralize and correlate logs with traces and other telemetry to make debugging easier.
- **Error tracking:** Detect errors quickly and investigate their root causes with the surrounding context.
- **SLA monitoring:** Track service-level objectives and identify when your application is approaching or exceeding defined thresholds.
- **Alarms and alerts:** Set up alerts for critical errors, performance degradation, SLA violations, and other anomalies so your team can react quickly.

To add it to this project, run this and approve the code it prints at [observe.nestjs.com/link](https://observe.nestjs.com/link) - signing up for free if you have no account:

```bash
$ npx @nestjs/observe link
```

It installs `@nestjs/observe`, wires it into `AppModule` and `main.ts`, and writes the app key and secret into `.env`, which every `nest start` script (`start`, `start:dev`, `start:debug`) then loads. In production, set `OBSERVE_APP_KEY` and `OBSERVE_APP_SECRET` in the environment instead.

Or do it by hand:

```bash
$ npm install @nestjs/observe
```

Then follow the [setup guide](https://docs.nestjs.com/observability/sdk) - it takes a single import and an app key.

The free plan needs no payment details and covers 300,000 events a month. You can also browse the [live demo](https://www.observe-demo.nestjs.com/dashboard) first - the whole dashboard over a busy service's data, with nothing to install.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Auto-instrument your application with [NestJS Observe](https://observe.nestjs.com). Distributed tracing, metrics, and logging made easy. Error tracking and performance monitoring for your NestJS applications.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).

## 启动本地 Supabase

在本地启动 Supabase，可以使用以下命令，务必开启本地的docker服务：

```bash
supabase start
npx supabase start 
```

## 开发接口文档

项目启动之后，开发环境可以通过`http://127.0.0.1:3000/api`访问开发接口文档。

## 邮箱验证

开发环境使用模拟邮箱（MailPit）进行收件。
打开页面`http://127.0.0.1:54324`即可找到所有的邮箱验证邮件。默认为这个端口，如果有修改，请根据实际端口访问。

## AI 能力提供

> tallybook项目介绍： 项目分为首页（统计查询/AI助手）、记账录入、分类管理、账单管理五个模块（首页不计为模块）。首页模块展示收支总览柱状图、近期记录列表，均可选择当日/7日/30日/全部的进出账；记账录入模块包含金额输入、收支类型选择、分类下拉、备注与日期选择，保存后存入本地数据库，支持CSV、Excel格式的导入导出；分类管理模块支持新增、修改、删除收支分类，方便管理自定义标签；统计查询模块按当日/7日/30日/全部总收支，展示收入，支出的占比、详细等，相当于首页点击进入的板块。AI助手模块，支持通过聊天的方式，AI通过调用工具回答用户的问题，例如本月开支多少，暴露MCP工具提供给大模型，模型识别用户语句中的金额、收支类型、交易分类、时间、备注等信息，自动生成记账记录并写入本地数据库。

基于 langchain.js 提供 AI 能力，为tally-book项目提供AI聊天功能，大模型识别用户的需求，通过工具进行回答或执行操作。
需要实现的有：

1. 回答例如“今天的支出是多少？”、“本月的收入情况如何？”等记账的相关问题。
2. 根据用户的指令，执行相应的操作，例如添加支出、收入记录等。
3. 模型识别用户语句中的金额、收支类型、交易分类、时间、备注等信息，自动生成记账记录并写入本地数据库。

## AI 对话上下文策略

AI 会话使用 LangGraph 检查点保存上下文，并采用“历史摘要 + 最近消息滑动窗口”的混合策略：

- 达到消息数阈值或模型上下文 token 上限的 70% 时，自动压缩更早的历史。
- 摘要中保留用户目标、约束、关键事实、已确认决定和未完成事项。
- 摘要后仍保留最近一段原始消息，保证短期细节不丢失。
- Supabase 中的完整消息记录不受影响，可继续用于消息列表和同步。

可通过环境变量调整：

- `AI_CONTEXT_WINDOW_MESSAGES`：保留的最近消息数，默认 `20`。
- `AI_CONTEXT_SUMMARY_TRIGGER_MESSAGES`：触发摘要的消息数，默认 `40`，且自动不小于保留窗口加 1。
- `DEEPSEEK_CONTEXT_TOKENS`：模型上下文 token 上限，默认 `1000000`。

## AI 记账工具

AI Agent 已将 `transactions` 服务封装为进程内 LangChain 工具：

- `get_transaction_summary`：统计今天、本周、本月、上月或自定义日期范围的收入、支出、净额和分类汇总。
- `list_transactions`：按类型、分类和日期范围分页查询记账明细。
- `get_transaction`：查询单条记账记录。
- `create_transaction`：从自然语言中提取金额、收支类型、分类、日期和备注并创建记录。
- `update_transaction`：修改指定记录。
- `delete_transaction`：删除指定记录。

工具通过 Agent 的运行时上下文接收当前用户和访问 token，仍复用 Supabase RLS，无法跨用户读写数据。创建、修改和删除会触发人工确认；只读查询会直接执行。目前未额外部署 MCP Server，现有工具已直接提供给应用内 AI Agent 使用。
