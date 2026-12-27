/** Mirrors the backend `ShowcaseStatus`; only an ACTIVE showcase uses a slot. */
export const isActiveShowcase = (showcase) => showcase?.status === 'ACTIVE';
