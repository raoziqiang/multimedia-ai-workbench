# MediaLens 多媒体 AI 分析工作台

本项目以 [Open WebUI](https://github.com/open-webui/open-webui) 为 AI 基础设施参考：用它连接模型、知识库（RAG）与工具；本工作台聚焦统一的媒体导入、任务选择和结果呈现。

## 本地启动

要求：Node.js 18+。在本目录运行：

```powershell
node server.mjs
```

浏览器打开 `http://localhost:4173`。

默认是透明的**演示模式**：会读取本地媒体元信息并生成可执行的分析队列，不会假装产生模型结论。

## 配置真实图片分析

设置一个 OpenAI Chat Completions 兼容视觉模型：

```powershell
$env:AI_BASE_URL = 'https://api.openai.com/v1'
$env:AI_API_KEY = '你的密钥'
$env:AI_MODEL = 'gpt-4.1-mini'
node server.mjs
```

密钥只在本地 Node 服务进程中使用，浏览器端不会保存它。上传的图片预览会传给所配置的模型服务；请仅上传有权处理的内容。

## 启动 Open WebUI 底座

安装 Docker 后：

```powershell
docker compose -f docker-compose.openwebui.yml -f docker-compose.dev.yml up -d
```

打开 `http://localhost:3000`。建议在 Open WebUI 中配置：

- 图片：视觉模型；
- 音频：语音转写 / 说话人分离工具；
- 视频：关键帧抽取 + 转写 + 视觉模型工具链；
- 文档：解析器与 RAG 知识库。

随后可将这些能力作为 Open WebUI 模型预设或工具，绑定到组织内部的媒体分析流程。

### 零云成本开发模式（默认）

无需创建 Azure 资源，也无需填写数据库密码。`docker-compose.dev.yml` 明确使用本机 Docker 卷中的 SQLite 数据库；删除 Docker 卷会一并删除本地聊天、账号和配置数据。MediaLens 工作台自身不保存上传文件或分析记录到数据库。

若你已经在 Azure 门户打开了“创建 PostgreSQL 灵活服务器”页面，请直接取消，不要点击“创建”。

## Neon 免费云数据库（可选）

需要从多台设备访问同一份测试数据时，可使用 Neon Free 的 PostgreSQL。它适合作为开发数据库，但不要把生产数据或敏感媒体元数据放入免费测试环境。

1. 在 Neon 控制台打开已创建项目，点击 **Connect**，复制 PostgreSQL 连接串；保留末尾的 TLS 参数（通常是 `sslmode=require`）。
2. 在本目录复制 `.env.neon.example` 为 `.env.neon`，把整条连接串填入 `DATABASE_URL=` 后面。该文件已被 Git 忽略；不要上传或发送给任何人。
3. 首次使用 Neon 数据库时，使用以下命令启动 Open WebUI：

```powershell
docker compose --env-file .env.neon -f docker-compose.openwebui.yml -f docker-compose.neon.yml up -d
```

Neon 连接成功后，Open WebUI 会自行初始化新表。它不会自动把已有本机 SQLite 数据迁移过去；若已有聊天记录，请先备份后再迁移。

为缩短首次启动，Neon 配置默认不下载本地 RAG 嵌入模型。聊天、模型连接和 Neon 数据库不受影响；需要文档知识库时，再在 Open WebUI 管理设置中配置 Ollama 或 OpenAI 兼容的嵌入模型。

## Azure PostgreSQL 数据库（仅生产环境可选）

`infra/main.bicep` 会创建 PostgreSQL 16 Flexible Server、`openwebui` 数据库和一条仅允许指定客户端 IP 访问的防火墙规则。它使用最低规格 `Standard_B1ms` 作为起点；这项 Azure 资源会产生费用。生产环境应将 Open WebUI 和数据库放在同一虚拟网络，并用私有终结点替代公网防火墙。

测试、原型和个人单机使用时请不要执行本节的 Azure 命令。

部署前先安装 Azure CLI、登录到目标订阅，并将 `infra/main.bicepparam` 中的服务器名、区域和应用出口公网 IP 改为真实值。密码不会写入文件，部署时由终端安全输入：

```powershell
az login
az account set --subscription '<订阅 ID 或名称>'
az group create --name 'rg-medialens-prod' --location 'eastasia'
az deployment group create --resource-group 'rg-medialens-prod' --parameters 'infra/main.bicepparam'
```

最后一条命令会安全提示输入未写入参数文件的管理员密码。需要 Azure CLI 2.53+；Azure CLI 会从 `.bicepparam` 文件定位相邻的 Bicep 模板。

将 `.env.azure.example` 复制为本地 `.env.azure`，填入部署输出中的主机名和 URL 编码后的密码。随后用 Azure 覆盖配置启动 Open WebUI：

```powershell
docker compose --env-file .env.azure -f docker-compose.openwebui.yml -f docker-compose.azure.yml up -d
```

Open WebUI 将通过 `DATABASE_URL` 使用 Azure PostgreSQL；它不会自动迁移已有 SQLite 聊天数据。若有现有数据，先按其[数据库迁移说明](https://docs.openwebui.com/troubleshooting/manual-database-migration/)备份和迁移。

## 许可提示

Open WebUI 当前包含多种许可和品牌保留要求。本项目不复制、修改或重新命名其代码；请在上线、分发或深度集成前阅读其最新 [LICENSE](https://github.com/open-webui/open-webui/blob/main/LICENSE) 与 [LICENSE_HISTORY](https://github.com/open-webui/open-webui/blob/main/LICENSE_HISTORY)。
