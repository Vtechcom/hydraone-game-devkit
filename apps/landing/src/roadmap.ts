/**
 * `#roadmap-<id>`, which the Gameplay Atlas links to, opens that stage of the
 * roadmap. Some browsers open a `details` around the target by themselves; this
 * covers the others.
 */
export const openStageFromAddress = (): void => {
  const show = (): void => {
    if (!location.hash.startsWith('#roadmap-')) return;
    const stage = document.getElementById(location.hash.slice(1))?.closest('details');
    if (!stage) return;
    stage.open = true;
    stage.scrollIntoView();
  };
  window.addEventListener('hashchange', show);
  // The browser scrolls to the target itself while the page loads: go after it.
  if (document.readyState === 'complete') show();
  else window.addEventListener('load', () => setTimeout(show));
};
