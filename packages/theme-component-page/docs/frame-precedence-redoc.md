---
id: frame-precedence-redoc
sidebar_position: 5
title: 框键先后演示（不写 scalar）
description: '同一页写 redoc / stoplight / iframe 三把键：同组的两把显式渲染器键按站点 `rules` 的顺序合成标签页（Redoc / Stoplight，默认 Redoc），不在组里的 `iframe` 轮不到。'
# 这一页也是 e2e 夹具：把 `rules` 那列第一把（`scalar:`）拿掉，同组剩下的两把显式渲染器键
# 按表序合成标签页 Redoc / Stoplight，默认是排第一的 redoc；不在组里的 `iframe:` 轮不到。
# spec 地址仍由 spec 键给（这一页是 OpenAPI，写 `oas3:`）；组触发规则同时命中，但显式选中了
# 哪些成员就只摆哪些，不把没写的 scalar 加进来。
# 正文在渲染后的页面上看不到：整页已经交给框了。
redoc: true
stoplight: true
oas3: /openapi-redoc.yaml
iframe: /404
---

# 框键先后演示（不写 scalar）

这一页同样什么都不摆出来 —— 同组的两把显式键合成一排渲染器标签页（按站点 `rules` 的顺序是
Redoc / Stoplight），默认选中排第一的 Redoc；`oas3:` 给的地址供两个渲染器共用。不在组里的
`iframe:` 轮不到。
