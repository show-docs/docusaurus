# 这一层是「这一页整页交给谁」的唯一套壳：站点配置里那一列 `rules` 给出先后，各包在自己的
# `loadContent()` 里交回组件与规则。站点自己那一条指向 `src/theme/ComponentPageDemo`，
# 命中 `componentPage: true` 的那一页，整个 `DocItem` 换成那个组件 —— 文档正文外壳
# （面包屑、正文、翻页、右侧目录）一并不要，站点的页脚照旧。
#
# 本层自己带的两件东西也在这里钉：`render: 'iframe'` 那条路走的那个通用框
# （`<iframe class="component-frame" src="/__component-frame/">`）和它背后那条框内路由。
Feature: theme-component-page

  Scenario: 命中那把键的页整页交给站点配置的组件
    Given 我打开组件接管示例页
    Then 这一页摆出组件从配置里拿到的标题
    And 它把命中的键值与这一页的标题都送进组件
    And 这一页没有本页 markdown 的正文
    And 这一页没有文档正文外壳
    And 这一页有站点的页脚
    And 浏览器里没有运行期错误

  # 落空 = 透明：这一层套在其余各层外面，不命中时一个字都不改。
  Scenario: 没写那把键的页照常是文档页
    Given 我打开 markmap 示例页
    Then 这一页的文档正文外壳还在
    And 这一页有站点的页脚
    And 浏览器里没有运行期错误

  # 那条框内路由正常只被外层那个 iframe 加载、数据靠握手从外层送进来。直接打开它就没有外层，
  # 于是这一页该停在「还没拿到数据」那一格：既不是 404，也不是空白，也不是组件报错。
  Scenario: 直接打开框内那条路由，只有等数据那一格
    Given 我直接打开通用框内那条路由
    Then 框里摆的是还没拿到数据那一格
    And 这一页没有站点的导航栏
    And 浏览器里没有运行期错误

  # 页面只写 spec 地址 `oas3:`：成员是三条 API 层在组件登记里用 `triggers` 自己声明的，
  # 站点配置里不再列一遍。装上三个包时按登记名排成 Redoc / Scalar / Stoplight，第一条是默认值。
  Scenario: 页面只写 spec 地址时，按装上的成员摆一排渲染器标签页
    Given 我打开多个渲染器切换示例页
    Then 渲染器标签页按登记名排成 Redoc、Scalar、Stoplight
    And 默认选中的标签页与框里的渲染器都是 Redoc
    When 我点渲染器标签页 Scalar
    Then 选中的标签页与框里的渲染器都换成 Scalar
    When 我点渲染器标签页 Stoplight
    Then 选中的标签页与框里的渲染器都换成 Stoplight
    And 浏览器里没有运行期错误

  # 同一组触发键在 AsyncAPI 页只列出声明了 `aas3` 的成员：Stoplight 只接 OpenAPI，
  # 所以它不在这一排标签页里 —— 成员按各自声明的那把键筛，不是按组里装了几个包。
  Scenario: 只写 AsyncAPI 的 spec 地址时，标签页里没有只接 OpenAPI 的渲染器
    Given 我打开 AsyncAPI 的渲染器切换示例页
    Then 渲染器标签页按登记名排成 Redoc、Scalar
    And 默认选中的标签页与框里的渲染器都是 Redoc
    When 我点渲染器标签页 Scalar
    Then 选中的标签页与框里的渲染器都换成 Scalar
    And 浏览器里没有运行期错误

  # 三个渲染器的 `#` 格式互不相通（Redoc 是 `#/orders/createorder`、Scalar 是
  # `#tag/orders/POST/orders`、Stoplight 是 `#/operations/…`），所以切换时按成员各记一份，
  # 切回来仍是原来那条接口。写回走 `replaceState`，不往浏览器历史里多塞一格。
  Scenario: 切走渲染器再切回来，外层那段深链按渲染器各记一份
    Given 我打开多个渲染器切换示例页
    And 我在外层地址里写上 Redoc 的深链
    When 我点渲染器标签页 Scalar
    Then 外层地址里的深链被清空
    When 我点渲染器标签页 Redoc
    Then 外层地址里又回到 Redoc 的那段深链
    And 浏览器里没有运行期错误
