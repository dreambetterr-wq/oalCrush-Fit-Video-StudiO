// Minimal stand-in for `remotion` when episode code is loaded in Node (scripts only; never rendered).
export const staticFile = (p) => p;
export const delayRender = () => 0;
export const continueRender = () => {};
export const cancelRender = () => {};
