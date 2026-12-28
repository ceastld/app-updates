# app-updates

多产品**版本检查 API** 和 Alinko 管理后台的请求统计接口。公开清单继续由 Cloudflare Workers 静态资源直接响应。

客户端当普通 HTTP API 用：`GET` 对应产品的 `version.json` 即可。本仓只放小体积清单；安装包 URL 指向 GitHub Releases、缤纷云或自有服务器。

## 端点

| 产品 | URL |
|------|-----|
| EA Clip / ClipHost | `https://update.alinko.cc/eaclip/version.json` |
| Reflex | `https://update.alinko.cc/reflex/version.json` |
| OmniTrigger 旧版兼容 | `https://update.alinko.cc/omnitrigger/version.json` |
| RaiShot | `https://update.alinko.cc/raishot/version.json` |
| cea.cliphost | `https://update.alinko.cc/cea.cliphost/version.json` |
| cea.cliphost.rust | `https://update.alinko.cc/cea.cliphost.rust/version.json` |
| cea.cliphost.rust.arm64 | `https://update.alinko.cc/cea.cliphost.rust.arm64/version.json` |
| 目录 | `https://update.alinko.cc/index.json` |

响应带 `Access-Control-Allow-Origin: *`，短缓存（约 60s）。检查频率由各客户端自己控制。

EA Clip 和 Reflex 由发布通知触发同步。仅 RaiShot 另有定时检查，用于在未收到发布通知时补同步。

## 请求统计

使用管理员账号登录 [Alinko 更新统计](https://alinko.cc/admin?panel=updates)。原有入口 `https://update.alinko.cc/`、`/stats` 和 `/stats/` 均跳转到这个固定地址，不转发查询参数。Alinko 主站负责登录和管理员权限校验。只有主站后端可请求 Worker 的 `GET /stats/api`，浏览器不接触服务令牌。

统计按北京时间展示今天、昨天的每小时趋势，或包含今天在内的近 7 个自然日。点击产品行可筛选，再次点击恢复全部产品。

页面按需查询 [Cloudflare 按域名汇总的 HTTP 请求](https://developers.cloudflare.com/analytics/graphql-api/tutorials/end-customer-analytics/)。统计仅包含到达 `update.alinko.cc` 的各产品 `version.json` 的外部 GET 请求，包含自动检查、手动检查和发版验证。HTTP 304 算正常响应，400 及以上算错误。统计不含 GitHub 回退或 CNB 下载量。无需修改客户端。

活跃用户估算仅使用 HTTP 2xx 和 3xx 的请求。Worker 查询时在内存中按来源 IP 去重，分别计算各产品和跨产品的独立 IP 数，只向主站返回汇总，不记录地址。近 7 天按整个时段去重，不累加每日数据。查询达到行数上限时会缩小时间范围再合并，若仍不完整则保留请求量，省略访客数据。

遇到 [Cloudflare 抽样](https://developers.cloudflare.com/analytics/graphql-api/sampling/) 时，仅展示样本中观察到的独立 IP 数，不按采样倍率放大。共享网络和抽样可能少计，网络切换和自动化请求可能多计。该指标用于观察活跃规模，无法识别个人或推算安装量。

### 启用和验证

1. 主站后端保管 32 字节的随机服务令牌，按 64 个小写十六进制字符编码，通过 `Authorization: Bearer <token>` 调用接口。对令牌文本的 UTF-8 字节计算 SHA-256，不加换行。将摘要的小写十六进制字符串设置为本仓库 Actions Secret `STATS_SERVICE_SHA256`。
2. 在 Cloudflare 保留 Worker Secret `STATS_ANALYTICS_TOKEN`，仅授予 `alinko.cc` 区域 [Analytics Read 权限](https://developers.cloudflare.com/fundamentals/api/reference/template/)。此凭据只在 Cloudflare 管理。发布时 CI 自动获取 `STATS_ZONE_ID`，仅更新区域 ID 和服务令牌摘要，保留已有分析令牌。
3. 验证旧入口返回 302，浏览器直连 `/stats/api?range=today` 返回 401 且没有密码弹窗。确认普通账号无法查看统计，管理员可查看今天、昨天和近 7 天，`/eaclip/version.json` 仍公开可读。

本地执行 `npm test` 验证时间边界、统计口径和访问控制。使用 `npx wrangler deploy --dry-run` 验证打包。测试不需要线上凭据，勿在源码或浏览器中存放分析令牌。

## EA Clip 自动同步

正式发版流程在 Release 及附件校验成功后，通过 `release-published` repository dispatch 主动通知 [update-api.yml](.github/workflows/update-api.yml)，随即同步版本清单并部署。没有服务端定时轮询；手动发布的正式 Release 也由发布仓库的 `release: published` 事件通知，支持手动补发失败通知。客户端启动后检查一次，此后每 5 小时检查。

只有正式 x64 便携 ZIP、构建清单、SHA256SUMS 三个附件完整上传，且 ZIP 有 GitHub SHA-256 摘要时，才自动更新 `public/eaclip/version.json` 并提交。清单包含 `sha256`、`size` 和版本说明，客户端正常检查只需一个小 JSON。为兼容 0.32.24 及之前的客户端，便携 ZIP 和校验文件固定使用 [GitHub Release](https://github.com/ceastld/eaclip/releases) 的下载地址。支持 [CNB](https://cnb.cool/alinko-downloads/eaclip/-/releases) 的客户端自行查找同版本 ZIP 并对照清单校验。脚本拒绝倒退版本、草稿、预发布、错误产品地址和同版本包摘要变化。

清单或部署配置变化时自动部署 Workers 静态资源，随后读回正式 API 验证版本、完整正文及 JSON/CORS 响应头。重复或迟到通知读取最新正式版本，清单及服务均未变更时不提交、不部署。失败时重跑该次 Actions，或手动补发通知；不使用定时任务重试。其它产品清单保持手动维护，push `main` 后同样自动部署。

部署须在本仓库 Actions Secrets 中配置 `CLOUDFLARE_API_TOKEN`，授予对应账户的 Workers 部署权限，再将仓库 Actions Variable `UPDATE_API_ENABLED` 设为 `true` 以启用自动任务；账户 ID 已在 `wrangler.toml` 中。未配置凭据时自动任务保持关闭，手动执行仍可检查部署设置。密钥不写入源码。流程参考 [Cloudflare GitHub Actions 文档](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/)。

2026-10-30 已配置独立部署凭据并启用自动任务。[首次实际运行](https://github.com/ceastld/app-updates/actions/runs/41110774093)通过清单回归、正式版本同步、Cloudflare 部署与线上 `0.32.5.0` 读回校验。

发布仓库 `ceastld/eaclip` 的 `APP_UPDATES_DISPATCH_TOKEN` Secret 只授予本仓库的 `Contents: write`，用于发送跨仓库通知；内置 `GITHUB_TOKEN` 仅限其所在仓库，不能替代该凭据。发布主工作流显式调用通知，覆盖 `GITHUB_TOKEN` 创建 Release 不触发另一条 `release` 工作流的情形。

推送链路已用现有正式版 `rust-v0.32.5` 实测：[发布仓库主动通知](https://github.com/ceastld/eaclip/actions/runs/41117864943)与[本仓库事件处理](https://github.com/ceastld/app-updates/actions/runs/41117885115)均成功。接收任务通过四项回归并读回线上 `0.32.5.0`；重复通知的清单和 API 均未变化，正确跳过部署。没有创建测试 Release。

## Reflex 发布同步

Reflex 复用同一 Workers 静态资源、域名和部署作业。`scripts/sync_omnitrigger.py` 从官方仓库最近 100 条公开发行中按 SemVer 选择最高版本；包含预发布版，与该产品现有 Windows 预览渠道一致。仅当 ZIP、SHA256SUMS 均上传完整，且 ZIP 有 GitHub SHA-256 摘要时才更新清单；拒绝版本倒退与同版本 ZIP 摘要变化。

清单沿用 `product`、`release`、`version`、`publishedAt`、`downloadUrl`、`sha256SumsUrl`、`sha256`、`size`、`notes` 字段。`release` 为 Cargo SemVer；纯三段数字的 `version` 追加 `.0`，带预发布后缀时保持原 SemVer。客户端正常检查只需一个小 JSON；下载仍使用原始 GitHub 发行包。

同一发行同时生成 Reflex 清单与旧版兼容清单，两个入口使用相同的版本号、文件大小和摘要。旧客户端依赖仓库改名后的下载重定向，请勿重新占用旧仓库名。

公开发行完成后，发布仓库向本仓库发送 `release-published` 通知，载荷为 `product=omnitrigger`、`repository=ceastld/reflex`、`tag=v<版本>`。接收作业校验产品与标签身份，运行两种产品的同步和回归，通过同一 Cloudflare 作业部署并分别读回验证。现有 EA Clip 通知与稳定版本规则保持原样。发布仓库需要配置仅对本仓库具有 Contents: write 权限的 `APP_UPDATES_DISPATCH_TOKEN`，不能使用仅限发布仓库的内置 `GITHUB_TOKEN`。

`scripts/sync_updates.py` 统一运行各自动同步产品。其他产品清单仍手动维护。

## RaiShot 正式版本同步

[RaiShot 补同步](.github/workflows/reconcile-raishot.yml) 计划在每小时第 17 和 47 分钟运行，也可从 `main` 手动触发。它沿用 `UPDATE_API_ENABLED` 开关，无需在发布仓库配置跨仓令牌。只读作业检查最新正式版、仓库清单和线上 API。清单有变化或线上版本落后时，单独的调度作业调用现有部署流程并限定 `product=raishot`。三者一致时无需提交或部署。检查出错时查看运行日志，实际部署与线上验证结果以 `Synchronize and deploy update API` 为准。

RaiShot 使用同一个静态 API 和部署工作流。收到 `product=raishot`、`repository=ceastld/raishot`、`tag=v<版本>` 的 `release-published` 通知，或手动运行工作流选择 `product=raishot` 时，脚本只同步 RaiShot 的 GitHub 最新正式 Release。安装包、便携包与各自的 SHA-256 附件齐全后才更新清单，并读回线上响应验证部署结果。

清单保留三段 `release`、四段 `version` 以及便携包的 `downloadUrl`、`sha256Url`，同时提供 GitHub 记录的 `sha256` 和 `size`。发布仓库通过相同权限范围的 `APP_UPDATES_DISPATCH_TOKEN` 发送事件。

## 本地验证与部署

```bash
python -m unittest discover -s scripts -p 'test_*.py' -v
python scripts/sync_updates.py
npm ci
npm run deploy
python scripts/sync_updates.py --verify-api --attempts 40
```

本地使用已登录的 Wrangler，或通过环境变量 `CLOUDFLARE_API_TOKEN` 注入部署密钥。不会上传安装包，也不会创建或修改产品 Release。
