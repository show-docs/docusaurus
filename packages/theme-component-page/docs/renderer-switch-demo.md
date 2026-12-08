---
id: renderer-switch-demo
sidebar_position: 4
title: 多个渲染器切换示例
description: 'frontmatter 只写 oas3:（不写任何渲染器键），整页换成一个同源框，顶上是一组渲染器标签页，框里按选中的那个渲染器渲染同一份文档。'
# 这一页不写 scalar / redoc / stoplight 里任何一把：那几把各管一个渲染器。这里只有 spec 地址
# `oas3:` —— 三条 API 渲染器包在组件登记里声明了同一个组 `api` 与触发键，theme-component-page
# 按触发键自动合成默认规则（判法 value、只读 frontmatter），站点的 rules 里不必列出这一组。
oas3: /openapi-scalar.yaml
---

# 多个渲染器切换示例

下面这些正文在渲染后的页面上**看不到**：这一页只写了 `oas3:`，命中的是组触发规则，整个
`DocItem` 换成一个同源框，顶上是一排渲染器标签页（`Redoc` / `Scalar` / `Stoplight`），框里用
当前选中的那个渲染器渲染 `oas3:` 给的同一份文档。这一段留给读仓库源文件的人。

- **页面只写 spec 地址**：`theme-scalar` / `theme-redoc` / `theme-stoplight` 各自在自己的
  `loadContent()` 里给组件登记写了 `group: 'api'`、`label` 与 `triggers`（`oas3` / `aas3`），
  `theme-component-page` 在 `allContentLoaded` 里按触发键自动合成默认规则。页面因此不需要
  知道装了哪几个包，站点配置里也不需要再列一遍成员 —— 装了就出现，没装就不出现。
- **成员按触发键分组**：每个成员只声明自己接得住的键。OpenAPI 页（`oas3:`）三个渲染器都在；
  AsyncAPI 3 页（`aas3:`）只有支持它的 `Redoc` / `Scalar`，`Stoplight` 不出现。
- **默认是哪个**：成员按**登记名**的固定字符串顺序排（`redoc` < `scalar` < `stoplight`），
  第一条就是默认渲染器，与插件声明顺序无关。某个触发键下只有一个成员时没有标签页，直接渲染它。
- **切换不换协议**：每个成员都还是那个通用框，换标签只换框里的登记名与 iframe 的 `key`；
  `#` 段按渲染器各记一份，切走再切回来还是原来那条接口。跨 iframe 的四条消息与亮暗那条通道
  一个字都没改（见 [`iframe-protocol.md`](./iframe-protocol.md)）。
- **单独要某一个渲染器**：站点 `rules` 里把 `scalar` / `redoc` / `stoplight` 排到默认触发规则
  之前，页面再写它自己的那一把键（`scalar: true` 等），那一页只渲染它、不会出现标签页。
