import { remarkWordCount } from '@show-docs/docusaurus-theme-word-count/remark';

import { getSwcJsMinimizerOptions } from '@docusaurus/faster';

// 站点根**刻意不是 ESM 包**：根 `package.json` 不写 `"type": "module"`，配置靠 `.mjs` 扩展名拿 ESM。
// 这是修 `.docusaurus/` 里 `require.resolveWeak` 报错的**唯一**产地 ——
// webpack 按「扩展名 + 最近 `package.json` 的 `type`」给模块判型：根上写了 `"type": "module"`，
// Docusaurus 生成的 `.docusaurus/*.js`（CJS 风格）就会被判成 `javascript/esm`，
// `require.resolveWeak(...)` 不被改写、原样进产物，而 SSG 注入的 `require` 没有它 ——
// `pnpm build` 当场死在 `TypeError: require.resolveWeak is not a function`。
//
// 这不是本仓库代码的问题（零自定义插件的最小站点 + `"type": "module"` 同样红）。不该为它给 webpack
// 打判型补丁（那会让所有源码被降级成 `javascript/auto`，`import` 语义变了比原报错更难查），也不该
// 让源码为它改回 CJS —— 去掉根上的 `"type"` 才是对准根因：`.docusaurus/` 是构建中间产物，模块格式
// 该由生成它的代码（CJS 风格）决定。所以实际落点只有这一处：配置用 `.mjs`（Docusaurus 按 `.mjs`
// 加载配置；无 `"type"` 时 `.js` 会被当 CJS）。
//
// 文档插件扫哪些文件。放在外面是因为两棵内容根要**同一份**清单：classic 预设里那一份与下面
// 单独挂的 `@docusaurus/plugin-content-docs`。抄两遍迟早会漂。
//
// 站点有**两棵内容根**：`packages/`（classic 预设那一份）与 `themes/`（下面单独挂的
// `@docusaurus/plugin-content-docs`）。两棵根的目录形状一致 —— 每个包的 `README.md` 就是它在
// 站点里的顶层页，包内 `docs/` 是它的子页 —— 所以这几条 glob 相对**各自的内容根**写，一份清单
// 两处用。
//
// `build/**` 前面那个 `**/` 不是多余的：micromatch 按「相对内容根」比，写成 `build/**` 只管得到
// 顶层那一层，`<包>/build/**` 这种产物目录仍然收得进来。
const DOCS_INCLUDE = [
  // 内容根自己那份 README：`packages/` 里它带 `slug: /` 落在主页，`themes/` 里它就是 `/themes/`
  'README.md',
  // 每个包的顶层页
  '*/README.md',
  // 包内文档与示例页
  '*/docs/**/*.{md,dbml}',
];

const DOCS_EXCLUDE = ['**/node_modules/**', '**/build/**', '**/.docusaurus/**'];

/**
 一份内容根共用的那几格。站点里有几份 docs 实例就调用几次：`include` / `exclude` 都是**相对 `path`
 那棵根**解释的，所以每份实例拿到的是自己那一棵根的判据，不是一串混在一起的 glob。
 `remarkPlugins` 两棵根要的是同一份（正文里 `::word-count` 那一格在 `md` / `mdx` 都靠这个插件渲染），
 所以也放这里，免得在两处各挂一遍迟早会漂。
*/
const docsScope = (path) => ({
  path,
  include: DOCS_INCLUDE,
  exclude: DOCS_EXCLUDE,
  remarkPlugins: [remarkWordCount],
});

/**
生产构建的 JS 压缩器要在**内联时保留函数名**：rspack 那一支的 SWC 压缩会把
`var Pwe = [Nwe]` 摊成 `var Zb = [function (e) { … }]`，名字一起收掉。styled-components 6
在安装 stylis 插件时只要求 `plugin.name` 非空，空名当场抛 #15，Redoc 那层只挂在它下面的
全局样式（`:where(:root)` 上的整份设计令牌，`--bg-color` 等）一行都不会落地 —— 页面在亮色下
看着差不多，切到暗色整块不变色，e2e 的配色判据量到的两处都是空串。补的是 `compress` 的
`keep_fnames`：名字留在那里，之后照常被 mangle 缩成短名也无妨，只要不是空串。

**不要顺手加 `mangle.keepFnNames`**：它连函数声明也不让改名，而 rspack 会把同一条 chunk 里
的模块拼进一个作用域，`@antv/x6-geometry` 等好几个模块各自声明了顶层 `function create`，
同名的一叠只剩最后一份 —— `Path.createSegment` 拿到的是 `Registry.create`，ERD 页的边一画
就抛 `Cannot read properties of null (reading 'x')`。实测加过它，那一页每次加载都挂。

只在 rspack 客户端那一支换：webpack 那一支的压缩器不是同一个类，这里原样放行；服务端编译
本就 `minimize: false`，没有压缩器可换。厂商那一份 `redoc.standalone.js` 里这个名字还在
（6.5.3 时代打的包），是我们这一遍再压缩时丢的；等 redoc 自己把插件名用
`Object.defineProperty` 钉住之后，这一格就能删。
*/
const keepFunctionNames = () => ({
  name: 'keep-function-names',
  configureWebpack(config, isServer, utils) {
    if (isServer || utils.currentBundler.name !== 'rspack') {
      return;
    }

    const { SwcJsMinimizerRspackPlugin } = utils.currentBundler.instance;
    const minimizers = config.optimization?.minimizer;

    if (!Array.isArray(minimizers)) {
      return;
    }

    const isSwc = (minimizer) =>
      minimizer instanceof SwcJsMinimizerRspackPlugin;
    const swcOptions = getSwcJsMinimizerOptions();
    const next = minimizers.map((minimizer) =>
      isSwc(minimizer)
        ? new SwcJsMinimizerRspackPlugin({
            // 与官方那一份同形（`minify` 要在这一层给，少了它插件什么都不做）。只补 `compress`
            // 的 `keep_fnames`，别碰 `mangle`：理由见上面那一格。
            minimizerOptions: {
              minify: true,
              ...swcOptions,
              compress: { ...swcOptions.compress, keep_fnames: true },
            },
          })
        : minimizer,
    );

    if (next.every((minimizer, index) => minimizer === minimizers[index])) {
      return;
    }

    // 数组要整份替换：默认的 merge 策略会把两份压缩器拼起来，旧的仍然跑一遍。
    return {
      mergeStrategy: { 'optimization.minimizer': 'replace' },
      optimization: { minimizer: next },
    };
  },
});

const config = {
  title: 'Docusaurus Themes',
  tagline: '主题预览',
  url: 'https://example.com',
  baseUrl: '/',
  onBrokenLinks: 'throw',
  organizationName: 'show-docs',
  projectName: 'docusaurus',
  i18n: {
    defaultLocale: 'zh-Hans',
    locales: ['zh-Hans'],
  },
  markdown: {
    emoji: false,
    hooks: {
      onBrokenMarkdownLinks: 'warn',
    },
  },
  plugins: [
    // 侧边栏徽标：给「新建」与「更新过」的页面挂一枚纯色点。判据是 **git**，画法在那一层
    // 自己的 `theme/DocSidebarItem/` 与 `components/`。
    //
    // 这一层是**主题层**：它覆盖的那两格由官方别名「全局赢家」那条规则决定 —— 站点层若再
    // swizzle 同一格就压过它。所以这两格只由那一层管，站点层不碰。
    //
    // 不带选项、也不转述内容根：注入包住站点全局的 `markdown.parseFrontMatter`，凡被解析的
    // markdown 都判；读那一格的只有文档插件的侧边栏，blog / pages 多出的那一格没人读。页面自己
    // 钉徽标用 `git_badge` 那把键，判据与徽标种类全在包里。
    '@show-docs/docusaurus-theme-git-badge',
    // `themes/` 那四个功能层主题包的文档：一份独立的 docs 实例，接法与预设里那一份同形
    // （清单还是 `DOCS_INCLUDE` / `DOCS_EXCLUDE` 那一份，只是相对 `themes/` 解释）。
    //
    // `id` 是必需的：同一个插件挂两次而不给 id，官方直接抛「Plugin IDs must be unique」。
    // `routeBasePath` 不能再用 `'/'` —— 每份 docs 实例都在**自己的** routeBasePath 上放一个
    // 版本首页，两份额都用 `'/'` 就会和主页（`packages/README.md` 的 `slug: /`）争同一格；
    // 于是这一族的地址带 `/themes` 那一段：`/themes/theme-viewer/docs/viewer-demo`。
    // 这一族的侧边栏另有自己的清单文件（docId 相对 `themes/`，形状与 `sidebars.mts` 共用同一份
    // 扫描逻辑）。
    [
      '@docusaurus/plugin-content-docs',
      {
        id: 'themes',
        routeBasePath: '/themes',
        sidebarPath: './sidebars-themes.mts',
        ...docsScope('themes'),
      },
    ],
    // 编译 `@show-docs` 家族随包发布、尚未编译的 `.ts` / `.tsx`：官方那条 babel 规则把整个
    // `node_modules` 排除在外，缺了它那些层与组件在打包时报 `Module parse failed`。判据与
    // 「认领范围为什么是 scope」记在 `packages/plugin-compile-source/README.md`。
    // 它和下面那项解析器是两件事（一个交 `module.rules`、一个交 `resolve.plugins`），
    // 谁先谁后不影响结果。
    '@show-docs/docusaurus-plugin-compile-source',
    // 链式覆盖：新增 `@theme-prev/X` 系列 specifier，不改 `@theme-original` 官方语义。
    // 不需要配置清单：这个数组的顺序就是层栈顺序。语义、推导与「改完源码要 `pnpm build:core`」
    // 的编译口径，记在 `packages/plugin-prev-layer-resolver/README.md`。
    // 上面两项不是层（都没有 `getThemePath()`），其余各项是层。
    // eslint-disable-next-line unicorn/prefer-module -- 本文件由 Docusaurus 的配置加载器执行，`require` 在那儿真实存在（`pnpm build` 绿即为证）
    require.resolve('@show-docs/docusaurus-plugin-prev-layer-resolver'),
    // 链底那一层：组件本体就在它那里（`theme/ChainDemo`），所以上面三层包得到东西。
    // 它必须排在 theme-a 之前 —— 层栈按声明顺序，链底要在被包的那几层下面。
    '@show-docs/theme-base',
    // 三层假主题：只用来钉「多个主题包裹同一个组件」这条链，各自不提供渲染器
    '@show-docs/theme-a',
    '@show-docs/theme-b',
    '@show-docs/theme-c',
    // 思维导图主题层：md 里 `markmap: true`（或一个选项对象）即在原文上方加导图。
    // 它不再提供 `DocItem`：在自己的 `loadContent()` 里交出一份组件与一条规则给下面的
    // component-page，命中后挂上它自己的 `theme/MarkmapPage`。
    '@show-docs/docusaurus-theme-markmap',
    // 关系图主题层：`.dbml` 文件在上方画关系图，正文附上各格式导出。
    // 它不提供 `DocItem`：loader 给 `.dbml` 页写出的 `dbml_json` 那条导出，由本层在自己的
    // `loadContent()` 里交给下面的 component-page，命中后挂上本包的 `theme/ErdPage`。
    // `exports` 是那一串「导出模板」页签，本包不随带模板 —— 每条指向一个外接模块，
    // 这里用的是站点自己那份：相对**站点根**的路径。
    [
      '@show-docs/docusaurus-theme-erd',
      {
        exports: [
          {
            id: 'table-names',
            label: '表清单',
            lang: 'text',
            module: './erd/table-names.mjs',
          },
        ],
      },
    ],
    // 差异视图主题层：md 里 `diff: true`（或一个路径 / `{ old, new }`）即在正文上方渲染差异。
    // 它不提供 `DocItem`：`diff` 那一页在自己的 `loadContent()` 里交给 component-page，
    // 命中后挂本包的 `theme/DiffPage`（与 markmap 同一形态）。
    '@show-docs/docusaurus-theme-diff',
    // 字数统计主题层：正文里写一行 `::word-count`，那一处就显示**自己所在内容根**的字数；
    // 写成 `::word-count{scope="page"}` 换成这一页、`folder`（含子目录）或 `site`（全站）。
    // 整站的数在配置期算好，页面按 `scope` 从生成模块里挑；每一块摆四栏明细（文件、文字、
    // 标题、正文结构），四个范围摆同一份，数字只出现在表里。本站两棵内容根各有一页写了
    // 这行指令 —— 示例页在 `default`，`themes/README.md` 落地页在 `themes` —— 两块各写自己那份。
    // 它不向 component-page 交规则：那一行 `::word-count` 由本包导出的 remark 插件
    // （`@show-docs/docusaurus-theme-word-count/remark`）在**语法树**上换成 `<__WordCount scope="…" />`
    // 并补一句 import —— 所以每棵内容根都要挂 `remarkPlugins: [remarkWordCount]`（见上面 `docsScope`，
    // 两棵根共用一份，不挂的那棵根里写了指令只会留一个空容器）。统计读的是**各 docs 实例已经加载到的
    // 那份清单**（不是重扫目录）；数的口径（正文按这一页 `markdown.format` 选 CommonMark / MDX 语法树数，
    // 非 markdown 的文档按整份文字数）在包 README。
    '@show-docs/docusaurus-theme-word-count',
    // 下面三条 API 层各在自己的 `loadContent()` 里交出一份组件与一条规则（`scalar` / `redoc` /
    // `stoplight`，都写 `true`），并在组件登记上声明 `group: 'api'` 与触发键（`oas3` / `aas3`；
    // Stoplight 只接 `oas3`）：页面只写 spec 地址就自动命中那一组标签页，不必写开关键。
    // 同源那份框、握手与框内页面都在下面的 component-page 里，**卸载
    // `@show-docs/docusaurus-theme-iframe` 它们照常可用**。
    '@show-docs/docusaurus-theme-scalar',
    '@show-docs/docusaurus-theme-redoc',
    '@show-docs/docusaurus-theme-stoplight',
    // iframe 主题层：只剩「整页交给一个**外部站点**的框」那一把键（`iframe: <地址>`，
    // `render` 用缺省的 `page`，所以那一格是站点正文里的一个普通组件）。跨源的地址算法
    // （`/` 打头补 origin、`?path=` 再解一层、https 页面上把 `http:` 升上来）归本包，
    // 口径全在 `packages/theme-component-page/docs/iframe-protocol.md`。
    '@show-docs/docusaurus-theme-iframe',
    // 「整页交给一个组件」的通用套壳：本层的插件选项里两格 —— `components` 是站点自己登记的
    // 组件（一个登记名 + 一个说明符，本站那一条指向站点自己的 `src/theme/ComponentPageDemo`，
    // 示例页 `/theme-component-page/docs/component-page-demo`），`rules` 是**这一页归谁**的那一列。
    //
    // 一列里的顺序是默认落点优先级（同组多把显式渲染器键同时命中时，也是标签页顺序与默认
    // 渲染器顺序）。本站把四条「整页交给一个框」的键按 e2e 钉的那个先后列出来
    // （scalar → redoc → stoplight → iframe）：同组显式键同时命中时合成一组标签页，
    // 不同组或整页接管的规则之间排在前面的先判。
    // 没在这一列里提过的默认规则（markmap / erd / diff，以及按 spec 触发键合成的 `oas3` /
    // `aas3`）按**键名的固定字符串顺序**接在后面，与上面 `plugins` 的声明顺序无关。
    //
    // 仓库里只有本层提供 `DocItem`，所以落空时交回官方那一份（`@theme-init/DocItem`），
    // 没有要串的链。上面各包交来的那几页也走这一张表，命中后分别由
    // `@theme/ScalarView` / `@theme/RedocView` / `@theme/StoplightView`（同源框，框内那份页面
    // 是 `@theme/ComponentFramePage`）/ `@theme/ExternalFrame` / `@theme/MarkmapPage` /
    // `@theme/ErdPage` / `@theme/DiffPage` 渲染 —— 这一层因此是「整页交给谁」的唯一套壳。
    // 本站的键是 `componentPage`（认真布尔 `true`），与那几把交来的键都不撞。
    [
      '@show-docs/docusaurus-theme-component-page',
      {
        components: [
          {
            id: 'site/ComponentPageDemo',
            component: '@theme/ComponentPageDemo',
          },
        ],
        rules: [
          {
            key: 'componentPage',
            component: 'site/ComponentPageDemo',
            props: { label: '组件接管了这一页' },
          },
          'scalar',
          'redoc',
          'stoplight',
          'iframe',
        ],
      },
    ],
    // 图片查看器主题层：它不看 frontmatter，判的是正文里有没有图片。这一层覆盖的是
    // `DocItem/Content`（其余各层覆盖的是 `DocItem`），拿的是官方那一份
    // （`@theme-init/DocItem/Content`），正文一个字都不改。
    '@show-docs/docusaurus-theme-viewer',
    // 导航栏那颗用户头像：它覆盖的是 `ColorModeToggle`（上面几层覆盖的是 `DocItem` /
    // `Footer/Copyright`），谁都不争同一格。
    //
    // 本站**故意不给 `userApi`**：这一层的开关就是那一格，不给时头像不出现、亮暗切换照旧，
    // 于是这一层在这里只被编译、被渲染一次「什么都没有」。真接上用户接口要写的那几格与
    // 「为什么本站看不到头像」，记在 `themes/theme-avatar/docs/avatar-demo.md`。
    '@show-docs/docusaurus-theme-avatar',
    // 页脚复制按钮：它覆盖的是 `Footer/Copyright`（上面几层覆盖的是 `DocItem` /
    // `DocItem/Content`），谁都不争同一格，放在层栈最外面。判据不是 frontmatter，
    // 而是站点有没有写 `themeConfig.footer.copyright`。
    '@show-docs/docusaurus-theme-copy-button',
    // 开发期编译加速：非 build 的客户端编译开 `lazyCompilation`（页面与依赖按需编译，首屏更快）。
    // 这一格在 webpack 下住 `experiments`、在 rspack 下住顶层并且要多挂一份中间件，插件按官方
    // 给 `configureWebpack` 的那格 bundler 信息自己选（细节与实测见该包 README）。
    // `configureWebpack` 不是站点配置的合法字段（配置 schema 会直接拒收），
    // 它只能是插件生命周期方法，所以逻辑放进 `packages/plugin-lazy-compilation/` 那个子包、
    // 在这里按包名挂上。
    // 这个插件没有主题目录，不参与上面的层栈推导（见 layers.mts 的过滤口径）。
    '@show-docs/docusaurus-plugin-lazy-compilation',
    // 生产构建的 JS 压缩器保留函数名（理由见上面那一格）。它有 `configureWebpack` 生命周期，
    // 不是站点配置的顶层字段，所以按插件对象挂进来；没有主题目录，不参与层栈推导。
    keepFunctionNames,
  ],

  presets: [
    [
      'classic',
      /**
      @type {import('@docusaurus/preset-classic').Options}
      */
      ({
        // 站点没有单独的首页组件：`packages/README.md` 就是主页（`slug: /` 落在这里）。
        // `routeBasePath: '/'` 把 docs 的前缀挪到根，于是没有「页面层」去和主题层争同一格。
        //
        // 这一份的内容根是 `packages/`：每个包的 `README.md` 就是它在站点里的顶层页（Docusaurus 认
        // `README.md` 是所在目录的索引页，所以地址是 `/theme-scalar/`），这个包 `docs/` 目录里的
        // 那几页 —— 示例页与维护者文档 —— 是它的子页（`/theme-scalar/docs/…`）。
        // 主页占的也是这一条规则的格子：内容根自己那份 `README.md` 是索引页，被 `slug: /` 挪到了根，
        // 所以内容根那一格本身没有单独的地址。
        // `themes/` 那一族走的是上面单独挂的那份实例，形状与这里同构，地址多 `/themes` 一段。
        // include 因此按包点名，而不是 `**/*.md`：包根下那些只给仓库读者看的说明
        // （包根上的其他 md、`*/build/` 里的产物）不进站点；仓库根那些说明
        // （根 README、`tools/README.md`、`src/theme/README.md`、`test/README.md`）在内容根之外。
        // 每一格对应哪个包、顺序怎么来，见 `sidebars.mts`（扫目录得到，没有手抄的清单）。
        docs: {
          routeBasePath: '/',
          sidebarPath: './sidebars.mts',
          ...docsScope('packages'),
        },
        blog: false,
        // 站点自己那份样式表：眼下只有那条四层链最外层 `[SITE]` 那道彩色虚线
        // （`src/css/custom.css` 没有自动生效的约定，必须由这里点名，路径按站点根算）。
        theme: {
          customCss: './src/css/custom.css',
        },
      }),
    ],
  ],

  // CSS 压缩器：官方默认是 cssnano 预设 + clean-css，其中 **clean-css 不认识 CSS Nesting**
  // （`&[data-v-…]` 那种）；`csso` 只是 css-minimizer-webpack-plugin 带来的备选，默认没走它。
  // `@scalar/api-reference` 那份样式表正好含嵌套，于是产物里 `@container client-libraries-list`
  // 那段被吃掉一条 `.client-libraries__select`，边界上还多出一个 `}`（括号总账 -1），
  // PostCSS 与 clean-css 各报一次，看着像「两条告警」，其实是同一个坏点。
  //
  // 换成 lightningcss：它认嵌套（不摊平时原样留着 `&`，浏览器认就直接跑），
  // 三条告警一起消失，`select` 那条规则回来。代价是产物大 9.7%（详见 issue #15 的实测表）。
  // 这一格显式留着是为了说明用途；其余 `future.faster` 键由下面 `v4.fasterByDefault` 一次填
  // true，不在 `future.faster` 下逐键重复。`gitEagerVcs` 也不抄在这里：`future` 对象一旦出现，
  // 官方 schema 会把没写的 `experimental_vcs` 默认成 `true`，再和 `gitEagerVcs: true` 组合成
  // `default-v2`（eager VCS）—— 构建日志里那条「VCS init」就是它。本站不展示 last update，
  // 但实测它不在关键路径上（约 3.25s，与 Load site 并行），所以保留默认，不为此再加配置；
  // 要彻底关掉得显式写 `experimental_vcs: false`，而不是删掉这一格。
  //
  // theme-viewer 也靠这一格：`viewerjs` 那份样式表同样是原生嵌套，本包已删掉自己那句
  // `postcss-nesting`，宿主没开 lightningcss 时它在 `loadContent()` 里直接报错。
  //
  // 依赖关系：这一格为 true 时 `@docusaurus/bundler` 会 `import('@docusaurus/faster')`，
  // 缺包直接抛错，所以 devDependencies 里那个包不是可选项；版本要跟 `@docusaurus/core` 同轨。
  future: {
    // experimental_vcs: {},
    v4: {
      useCssCascadeLayers: false,
      fasterByDefault: true,
      mdx1CompatDisabledByDefault: false,
      removeLegacyPostBuildHeadAttribute: true,
    },
  },
  themeConfig: {
    // navbar 给两棵内容根各一格。`docSidebar` 链的是**那份侧栏自己的索引页**：官方从侧栏第一项
    // 算出那条地址（`docs` 那格落 `/`，`themes` 那格落 `/themes/`），所以这里只点名侧栏，
    // 不抄任何 href —— 新增一个包不必回来改这一格。
    navbar: {
      title: 'Theme Override Test',
      items: [
        { type: 'docSidebar', sidebarId: 'docs', label: '包' },
        {
          type: 'docSidebar',
          sidebarId: 'themes',
          // 第二棵根是另一份 docs 实例（插件 `id: 'themes'`）：侧栏名与 docId 都住在它自己的
          // 命名空间里，不写这一格会去 `default` 那份实例里找一个叫 `themes` 的侧栏。
          docsPluginId: 'themes',
          label: '主题包',
        },
      ],
    },
    footer: {
      style: 'dark',
      // 页脚不摆链接：清单只由侧栏自动给（见 packages/README.md 与 themes/README.md），页脚再抄
      // 一份就是第二处要跟着新增页面改的地方。navbar 那两格不算抄 —— 它们点名的是两份侧栏，
      // 地址由官方算出来，新增包不进 navbar。
      // 这一格留着 `copyright` 两件事才成立：页脚整块还在（`test/e2e` 那两条
      // 「这一页有/没有站点的页脚」判的是它收没收起），以及页脚复制按钮那层有地方挂。
      copyright:
        'Theme Override Test —— 本页脚由站点 themeConfig.footer 配置。',
    },
  },
};

export default config;
