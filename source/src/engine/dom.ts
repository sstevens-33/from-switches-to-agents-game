type Child = Node | string | null | undefined | false;

/** Creates an element. 'props' are properties, 'attrs' are attributes. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<Omit<HTMLElementTagNameMap[K], 'style'>> & { attrs?: Record<string, string> } = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const { attrs, ...rest } = props;
  const node = Object.assign(document.createElement(tag), rest);
  for (const [key, value] of Object.entries(attrs ?? {})) node.setAttribute(key, value);
  node.append(...children.filter((c): c is Node | string => c !== null && c !== undefined && c !== false));
  return node;
}

export const button = (label: string, onClick: () => void, className = ''): HTMLButtonElement =>
  el('button', { type: 'button', textContent: label, onclick: onClick, className });

export const reducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

/** A pop-up that traps focus and closes with Escape. Resolves when it closes. */
export function openDialog(title: string, body: (close: () => void) => Node[], className = ''): Promise<void> {
  return new Promise((done) => {
    const heading = el('h2', { textContent: title, id: 'dialog-title' });
    const dialog = el('dialog', { className, attrs: { 'aria-labelledby': 'dialog-title' } });
    const close = () => dialog.close();
    dialog.append(heading, ...body(close));
    dialog.onclose = () => {
      dialog.remove();
      done();
    };
    // A click on the backdrop lands on the dialog itself.
    dialog.onclick = (e) => {
      if (e.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if (!inside) close();
    };
    document.body.append(dialog);
    dialog.showModal();
  });
}

export function download(name: string, content: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
  el('a', { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
