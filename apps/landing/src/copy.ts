/** The copy buttons only exist for readers with JavaScript. The text is read at the click. */
export const wireCopyButtons = (): void => {
  for (const button of document.querySelectorAll<HTMLButtonElement>('.copy')) {
    const source = document.getElementById(button.dataset.copy ?? '');
    if (!source) continue;
    const text = button.querySelector('span');
    if (!text) continue;
    const label = text.textContent;
    let reset = 0;
    const say = (message: string): void => {
      text.textContent = message;
      clearTimeout(reset);
      reset = window.setTimeout(() => (text.textContent = label), 2500);
    };
    button.hidden = false;
    button.addEventListener('click', () => {
      navigator.clipboard.writeText(source.textContent).then(
        () => say(button.dataset.done ?? ''),
        () => {
          getSelection()?.selectAllChildren(source);
          say(button.dataset.selected ?? '');
        },
      );
    });
  }
};
