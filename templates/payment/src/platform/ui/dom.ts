type Child = Node | string | null | false | undefined;

type Props<K extends keyof HTMLElementTagNameMap> = Partial<Omit<HTMLElementTagNameMap[K], 'style' | 'children'>> & {
  data?: Record<string, string>;
};

/** Creates an element. Text is always inserted as text, never as HTML. */
export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Props<K> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const { data, ...rest } = props;
  const element = Object.assign(document.createElement(tag), rest);
  if (data) Object.assign(element.dataset, data);
  element.append(...children.filter((child): child is Node | string => Boolean(child)));
  return element;
}

export function button(label: string, onClick: () => void, className = 'primary', disabled = false): HTMLButtonElement {
  return h('button', { type: 'button', className, disabled, onclick: onClick }, label);
}
