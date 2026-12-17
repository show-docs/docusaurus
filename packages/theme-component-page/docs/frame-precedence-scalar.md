---
id: frame-precedence-scalar
sidebar_position: 4
title: 框键先后演示（四把都写）
description: '同一页写满 scalar / redoc / stoplight / iframe 四把键：同组的三把显式渲染器键按站点 `rules` 的顺序合成标签页（Scalar / Redoc / Stoplight，默认 Scalar），不在组里的 `iframe` 轮不到；按触发键合成的组规则不会扩大或替换显式选中的成员。'
# 这一页是 e2e 的夹具（`test/e2e/features/frame-precedence.feature`）：四把键同时写在
# frontmatter 里，判的是 component-page 那张规则表：各层在自己的 `loadContent()` 里交回自己的
# 组件与规则，最终顺序由**站点配置里那一列 `rules`** 定（`docusaurus.config.mjs`：scalar → redoc
# → stoplight → iframe）。
# 三条 API 层同属一个可切换渲染器组（`group: 'api'`），那三把显式布尔键同时命中时不是互相争
# 这一页，而是合成一排标签页：顺序就是站点 `rules` 的那一列（Scalar / Redoc / Stoplight），
# 第一条 scalar 是默认渲染器。spec 地址由 `oas3:` 给；组触发规则同时命中但这里已有显式键，
# 它只负责让这一页落入这一组，不会替换显式选中的成员。不在这个组里的 `iframe:` 轮不到
# （第一条命中已经落在组里）。
# 正文在渲染后的页面上看不到：整页已经交给框了。
scalar: true
redoc: true
stoplight: true
oas3: /openapi-scalar.yaml
iframe: /404
---

# 框键先后演示（四把都写）

这一页什么都不摆出来 —— 三条 API 显式键合成一排渲染器标签页（按站点 `rules` 的顺序是
Scalar / Redoc / Stoplight），默认选中排第一的 Scalar，框里也就先渲染 Scalar；`oas3:` 给的地址
供三个渲染器共用。不在这个组里的 `iframe:` 轮不到。
