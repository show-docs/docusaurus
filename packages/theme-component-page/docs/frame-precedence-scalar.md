---
id: frame-precedence-scalar
sidebar_position: 4
title: 框键先后演示（四把都写）
description: '同一页写满 scalar / redoc / stoplight / iframe 四把键，生效的是站点 `rules` 清单里排在前面的 scalar 那一把（按触发键自动合成的组规则排在站点那一列之后）。'
# 这一页是 e2e 的夹具（`test/e2e/features/frame-precedence.feature`）：四把键同时写在
# frontmatter 里，判的是 component-page 那张规则表：各层在自己的 `loadContent()` 里交回自己的
# 组件与规则，最终顺序由**站点配置里那一列 `rules`** 定（`docusaurus.config.mjs`：scalar → redoc
# → stoplight → iframe），第一个命中就换框 —— 这一页应该摆 scalar 那个框，另外三把一概轮不到。
# 三条 API 层是布尔键（`scalar: true`），spec 地址由 `oas3:` / `aas3:` 给。
# 只写 `oas3:` 时本层还会按触发键合成一条组规则（页面上是一排渲染器标签页）；那几条排在站点
# 那一列之后，所以这里显式写的四把键把它们全挡在后面 —— 这一页没有标签页。
# 正文在渲染后的页面上看不到：整页已经交给框了。
scalar: true
redoc: true
stoplight: true
oas3: /openapi-scalar.yaml
iframe: /404
---

# 框键先后演示（四把都写）

这一页什么都不摆出来 —— 四把键里站点 `rules` 那列排第一的 `scalar:` 生效，整页交给 scalar 那个框。
`oas3:` 本来会合成一排渲染器标签页，但那条组规则排在这些显式键之后，所以这里也看不到标签栏。
