let query = null;

/** Has the visitor asked for less motion? One shared query: frames ask this many times a second. */
export const calm = () => (query ??= window.matchMedia("(prefers-reduced-motion: reduce)")).matches;
