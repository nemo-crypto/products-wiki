# Products Wiki · 交易所产品知识库

[后端实现指南 · 23 个模块与 140 个子模块](wiki/cex/后端实现.md)

**[在线阅读](https://nemo-crypto.github.io/products-wiki/)** · [文档目录](wiki/README.md) · [完整业务树](wiki/cex/业务树.md) · [构建与发布](wiki/site/DEPLOY.txt)

从用户注册、身份认证到交易、清算和资金结算，按业务场景查阅产品需求、角色权限、计算规则和验收用例。目前收录中心化交易所的 **23 个模块、140 个子模块、617 个业务主题**。

[![知识库首页与可折叠业务目录](.github/wiki-preview.png)](https://nemo-crypto.github.io/products-wiki/)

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

在 [wiki/cex](wiki/cex/) 维护业务文档，在 [wiki/site](wiki/site/) 维护阅读器。提交至 `main` 的知识库变更会触发 [GitHub Actions](https://github.com/nemo-crypto/products-wiki/actions/workflows/wiki-pages.yml) 校验、构建并发布到 GitHub Pages。
