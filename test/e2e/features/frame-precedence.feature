# 「整页交给一个框」这一族的四把键，组件与规则由各层在自己的 `loadContent()` 里交给
# `theme-component-page`；最终那张规则表的顺序由**站点配置里那一列 `rules`** 定
# （本站 scalar → redoc → stoplight → iframe，见 `docusaurus.config.mjs`）。这一条用例钉的是：
# 同组（`group: 'api'`）的好几把显式渲染器键同时命中时，它们不是互相争这一页，而是按站点
# `rules` 的顺序合成一排标签页（第一条是默认渲染器）；同页的 `oas3:` 触发键只提供 spec 地址，
# 不会替换显式选中的成员；不在这个组里的 `iframe:` 轮不到。口径见
# `packages/theme-component-page/docs/iframe-protocol.md` 的「规则表」一节。
# 三条 API 层的键是布尔（`scalar: true`……），spec 地址由两把 spec 键给（`oas3:` 摆 OpenAPI、
# `aas3:` 摆 AsyncAPI 3）；`iframe:` 嵌外部页面，与这两把无关。
#
# 几个标签页共享**同一个框**：`<iframe class="component-frame" src="/__component-frame/">`，
# 区别只在框里渲染的是哪一个组件（由 `id` 经握手送进框内），所以「当前是哪一个」是按**框里长
# 出来的那棵渲染根**量的，不是按框的类名或地址。
Feature: component-page 规则表 —— 同组多把显式渲染器键合成标签页

  Scenario: 四把键同写的页面，三条 API 显式键合成标签页、默认 scalar
    Given 我打开四把键同写的演示页
    Then 这一页只摆一个框，而且是 scalar 那一个
    And 这一页的渲染器标签页按规则表顺序排成 Scalar、Redoc、Stoplight
    When 我点渲染器标签页 Redoc
    Then 选中的标签页与框里的渲染器都换成 Redoc
    And 这一页没有文档正文外壳
    And 这一页没有站点的页脚
    And 浏览器里没有运行期错误

  # 拿掉 scalar 那把，剩下两把同组显式键按站点 `rules` 的顺序合成 Redoc / Stoplight，默认 redoc。
  Scenario: 不写 scalar 的页面，标签页是 Redoc、Stoplight、默认 redoc
    Given 我打开不写 scalar 的三把键演示页
    Then 这一页只摆一个框，而且是 redoc 那一个
    And 这一页的渲染器标签页按规则表顺序排成 Redoc、Stoplight
    When 我点渲染器标签页 Stoplight
    Then 选中的标签页与框里的渲染器都换成 Stoplight
    And 这一页没有文档正文外壳
    And 这一页没有站点的页脚
    And 浏览器里没有运行期错误
