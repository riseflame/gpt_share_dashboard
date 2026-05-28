# Sub2API 用量仪表盘

[English](README.md) | 简体中文

这是一个面向共享 Sub2API 账号的私有用量仪表盘。它会按 API key 归属统计用量，并展示今日费用、近期用量趋势、成员明细、最近请求、账号额度窗口和整体号池状态。

![Sub2API 用量仪表盘截图](public/dashboard-screenshot.png)

## 功能特性

- 展示号池今日、近 7 天和近 30 天费用概览。
- 根据 Sub2API API key 展示成员用量明细。
- 展示最近请求记录，包括模型、Token 数量、费用和时间。
- 展示最近 30 天总用量和成员用量趋势。
- 展示 5 小时和 7 天 Codex 额度窗口。
- 通过 Next.js App Router 的服务端路由加载数据。
- 默认读取 PostgreSQL 真实数据，也支持 Sub2API 后台 API 回退和演示数据回退。

## 技术栈

- Next.js App Router
- React 18
- TypeScript
- Tailwind CSS
- PostgreSQL，通过 `pg` 连接

## 环境要求

- Node.js 18 或更高版本
- npm
- 可访问 Sub2API PostgreSQL 数据库，或具备 Sub2API 管理员账号用于 API 适配器

## 配置

复制示例环境变量文件，并按你的服务器情况修改：

```bash
cp .env.example .env.local
```

常用变量如下：

```bash
SUB2API_BASE_URL=https://sub2api.example.com
SUB2API_ADMIN_EMAIL=admin@sub2api.example
SUB2API_ADMIN_PASSWORD=change-me
SUB2API_USAGE_PATHS=/api/usage,/api/admin/usage,/api/dashboard/usage
DASHBOARD_CACHE_SECONDS=60

SUB2API_DB_NAME=sub2api
SUB2API_DB_HOST=/var/run/postgresql
SUB2API_DB_USER=root
DASHBOARD_DATA_SOURCE=postgres

API_KEY_MEMBERS=[{"id":"member-1","name":"Member One","apiKey":"sk-your-key","note":"shared account member","color":"#2563eb"}]
```

### 数据来源

默认情况下，仪表盘会从本机 Sub2API PostgreSQL 表读取真实用量数据：

- `api_keys`
- `accounts`
- `usage_logs`

默认连接方式适用于本机 peer-auth：数据库名为 `sub2api`，主机为 `/var/run/postgresql`，用户为 `root`。如果需要完整连接串，可以设置 `DATABASE_URL`。

将 `DASHBOARD_DATA_SOURCE` 设置为 `sub2api-api` 时，会跳过 PostgreSQL，改用 Sub2API 后台 API 适配器。此模式会使用 `SUB2API_BASE_URL`、`SUB2API_ADMIN_EMAIL`、`SUB2API_ADMIN_PASSWORD` 和 `SUB2API_USAGE_PATHS` 登录并读取用量接口。

如果 PostgreSQL 和 Sub2API API 适配器都不可用，仪表盘会回退到演示数据，并在页面中显示警告信息。

### 成员映射

使用 PostgreSQL 时，成员名称来自 `api_keys.name`；成员用量表不会显示 API key 的真实值。

使用 Sub2API API 适配器或演示数据时，可以通过 `API_KEY_MEMBERS` 配置成员映射。它是一个 JSON 数组，每个成员必须包含 `name` 和 `apiKey`，`id`、`note` 和 `color` 可选。

不要把管理员凭据暴露给浏览器，也不要把真实 `.env.local` 提交到仓库。

## 本地开发

安装依赖：

```bash
npm install
```

启动开发服务器：

```bash
npm run dev
```

打开 `http://localhost:3000`。

如果服务器内存较小，例如约 2 GB RAM，建议使用低内存命令：

```bash
npm run dev:low
```

## 验证

```bash
npm run lint
npm run typecheck
npm run build:low
```

低内存脚本会设置 `NODE_OPTIONS=--max-old-space-size=512` 并关闭 Next telemetry。对于内存受限的服务器，建议准备 1 GB swap 文件，以便安装依赖和执行生产构建。

## 数据流

1. 页面和 API 路由调用 `src/lib/usage/dashboard.ts` 中的 `getDashboardData`。
2. PostgreSQL 适配器 `src/lib/usage/postgres.ts` 读取 Sub2API 的 `api_keys`、`accounts` 和 `usage_logs` 表。
3. 如果 PostgreSQL 不可用，可以回退到 `src/lib/sub2api/client.ts` 中的 Sub2API API 适配器。
4. 原始用量数据会被整理成概览、成员列表、30 天时间序列和最近事件。
5. 仪表盘页面和 `/api/dashboard/*` 路由消费整理后的数据。

## API 路由

- `GET /api/dashboard` 返回完整仪表盘数据。
- `GET /api/dashboard/summary` 返回账号级汇总和额度数据。
- `GET /api/dashboard/members` 返回成员级用量汇总。
- `GET /api/dashboard/timeseries` 返回最近 30 天用量。
- `GET /api/dashboard/events` 返回最近用量事件。

## 部署

对于小型私有服务器，可以将应用放在 Nginx 后面，并使用 PM2、systemd 或其他进程管理器运行：

```bash
npm run build:low
npm run start
```

生产环境变量建议放在进程管理器中，不要把真实凭据写入仓库。

如果服务器在安装依赖或生产构建时卡住，先检查 swap：

```bash
swapon --show
free -h
```