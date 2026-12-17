/**
组规则那一格：同一页在几个渲染器之间切换。

成员与标签来自组件登记里的 `group` / `label` / `triggers`：只写触发键时，`src/contribute.mts`
合成的那条组规则按登记名排好序；同组多把显式渲染器键同时命中时，`lib/component-page.ts` 的
`resolveComponentPage()` 按规则表顺序把它们收成这一份。所以这一格不认业务键、不认包名：给它
一份 `variants`，它就摆一排标签页，选中哪个就把哪个登记名交给同一个 `ComponentFrame`。组件
代码、握手循环、框的版式都还是那一份 —— 换标签只是换框里的登记名与那个 iframe 的 `key`
（`key` 一换，旧框卸载、新框按新的登记名重新握手）。

**每个渲染器的 `#` 段分开记**：三个渲染器各自认的接口深链不一样，切走时把外层当前那段记在这个
成员名下，切回来再写回去。写回走 `replaceState`，所以切标签不会在浏览器历史里多出一格。
*/
import './component-variants.css';

import { useRef, useState } from 'react';
import type { ReactNode } from 'react';

import type {
  ComponentPageValue,
  ComponentPageVariant,
} from '../types/component-page.ts';

import { ComponentFrame } from './component-frame.tsx';

type Props = {
  /** 那一组的成员；顺序就是标签页的顺序，第一条是默认渲染器。 */
  variants: readonly ComponentPageVariant[];
  /** 命中的那把键写下的值。 */
  value: ComponentPageValue;
  /** 这一页的 frontmatter 整份。 */
  frontMatter?: Record<string, unknown>;
  /** 规则里 `props` 那一格。 */
  props?: Record<string, unknown>;
};

/** 把外层地址里的 `#` 段换成 `hash`（不改路径与查询，也不新增历史记录）。 */
function replaceHash(hash: string): void {
  const { pathname, search } = window.location;

  window.history.replaceState(null, '', `${pathname}${search}${hash}`);
}

/**
这一页要渲染的那一组：标签页 + 当前选中的那个框。

成员少于两个时不出标签页，直接把那一个交给 `ComponentFrame` —— 那一格与普通 iframe 规则
完全一样（那把触发键下只有一个成员，通常是只装了一个接得住它的渲染器包）。
*/
export function ComponentVariants({
  variants,
  value,
  frontMatter,
  props,
}: Props): ReactNode {
  const [selectedId, setSelectedId] = useState(variants[0]!.id);
  /** 每个成员上一次站到的 `#` 段；切走时存、切回来时取。 */
  const savedHashes = useRef(new Map<string, string>());

  const selected =
    variants.find((variant) => variant.id === selectedId) ?? variants[0]!;

  const select = (nextId: string): void => {
    if (nextId === selectedId) {
      return;
    }

    savedHashes.current.set(selectedId, window.location.hash);
    replaceHash(savedHashes.current.get(nextId) ?? '');
    setSelectedId(nextId);
  };

  return (
    <div className="component-variants">
      {variants.length > 1 && (
        <div
          aria-label="渲染器"
          className="component-variants-tabs"
          role="tablist"
        >
          {variants.map((variant) => (
            <button
              key={variant.id}
              aria-selected={variant.id === selectedId}
              className={
                variant.id === selectedId
                  ? 'component-variants-tab component-variants-tab--active'
                  : 'component-variants-tab'
              }
              onClick={() => {
                select(variant.id);
              }}
              role="tab"
              type="button"
            >
              {variant.label}
            </button>
          ))}
        </div>
      )}
      <div
        aria-label={selected.label}
        className="component-variants-panel"
        role="tabpanel"
      >
        <ComponentFrame
          key={selected.id}
          componentId={selected.id}
          frontMatter={frontMatter}
          props={props}
          value={value}
        />
      </div>
    </div>
  );
}
