# Products Wiki · 产品业务知识库

[在线阅读](https://nemo-crypto.github.io/products-wiki/) · [DEX 兑换试算](https://nemo-crypto.github.io/products-wiki/#dex/计算口径与复算.md) · [在线切换 DEX](https://nemo-crypto.github.io/products-wiki/#dex) · [DEX 业务树](wiki/dex/业务树.md) · [后端服务](wiki/dex/后端实现.md) · [跨模块联调](wiki/dex/场景导航.md) · [公式复算](wiki/dex/计算口径与复算.md) · [协议资料](wiki/dex/协议对照.md)

DEX 收录 18 个模块、36 个子模块、72 个主题，覆盖 EVM 与 Solana 交易、AMM、订单簿、意图、流动性、永续、治理和数据对账。

[DEX 业务码与实现索引](wiki/dex/实现场景索引.md) · [并发写入与回放约定](wiki/dex/后端实现.md#写入与回放约定)

在网站按 ⌘ K 或 Ctrl K，输入 `LIQUIDATION_UNCERTAIN`、`/bridge/refund` 或 `DEX-04-01-01`，查看对应主题的处理步骤、失败分支与复测数据。模块后端文档提供参考 SQL。在 wiki 目录运行 `python3 scripts/check_dex.py` 可在 SQLite 内存库复查条件更新示例。

## CEX 中心化交易所

[撤单回放 · 对比三种成交与撤单顺序](wiki/cex/08-现货与订单执行/后端实现.md#逐笔回放--撤单途中又成交一笔) · 在线阅读器左侧选择「撤单回放」可逐步核对余额。

[按 23 个模块查找 140 组跨步骤联调场景](wiki/cex/跨步骤业务联调.md)

[后端实现指南 · 23 个模块与 140 个子模块](wiki/cex/后端实现.md)

**[在线阅读](https://nemo-crypto.github.io/products-wiki/)** · [文档目录](wiki/README.md) · [完整业务树](wiki/cex/业务树.md) · [构建与发布](wiki/site/DEPLOY.txt)

从用户注册、身份认证到交易、清算和资金结算，按业务场景查阅产品需求、角色权限、计算规则和验收用例。目前收录中心化交易所的 **23 个模块、140 个子模块、617 个业务主题**。

[![业务域切换与 DEX 模块目录](.github/wiki-preview.png)](https://nemo-crypto.github.io/products-wiki/)

## 按业务流程联调

[按模块选择 23 组联调演练](wiki/cex/后端实现.md#联调演练索引)

每个主题的「业务实现流程」列出处理顺序、边界判断和相关记录。点击「查看本节后端实现」可核对模块数据结构、接口与异常处理，再从「逐项流程」返回具体操作。步骤采用参考设计，仍需确认的政策和参数见各页待决项。

以[部分成交与撤单](wiki/cex/08-现货与订单执行/02-撮合与订单管理/02-部分成交与撤单.md#业务实现流程)为例，先确认引擎受理顺序，再核对最终数量与冻结余额。对照[后端逐笔回放](wiki/cex/08-现货与订单执行/后端实现.md#逐笔回放--撤单途中又成交一笔)验证重复回报。

## 从问题开始

| 想了解什么 | 阅读入口 |
| --- | --- |
| 身份审核退回后，哪些材料需要重新核验？ | [个人认证 KYC](wiki/cex/03-身份认证与合规/01-身份审核/01-个人认证-KYC.md) |
| 跟单只成交了一部分，剩余资金和保护单怎么处理？ | [跟单执行与偏差](wiki/cex/12-策略与跟单/02-带单与跟单/03-跟单执行与偏差.md) |
| 撤单后余额、逐仓强平价和代理返佣怎么算？ | [计算口径与复算](wiki/cex/计算口径与复算.md) |
| 遇到跨模块异常，由谁接手？ | [场景导航](wiki/cex/场景导航.md) |
| 不同平台对同一业务有哪些处理差异？ | [产品对照](wiki/cex/产品对照/README.md) |

## 使用与维护

在在线阅读器中用左侧目录逐级展开，或按 `⌘ K` / `Ctrl K` 搜索标题和需求编号。点击流程图可查看原尺寸并缩放。

文档中的流程和算例供产品评审使用。实际费率、地区限制和生效条件请以对应平台的最新规则为准。

在 [CEX](wiki/cex/) 和 [DEX](wiki/dex/) 维护业务文档，新增业务域见[接入说明](wiki/site/DEPLOY.txt)，在 [wiki/site](wiki/site/) 维护阅读器。提交至 `main` 的知识库变更会触发 [GitHub Actions](https://github.com/nemo-crypto/products-wiki/actions/workflows/wiki-pages.yml) 校验、构建并发布到 GitHub Pages。
