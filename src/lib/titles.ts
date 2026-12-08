/** The text of a leading `# Heading`, if the body starts with one. */
export const getH1Title = (body: string): string | undefined => {
  const firstLine = body.split("\n", 1)[0]?.trim();
  const match = firstLine?.match(/^#\s+(.+)$/);
  return match?.[1].trim();
};

/** `base`, or `base (1)`, `base (2)`… — the first one not in `taken`. */
export const makeUniqueTitle = (base: string, taken: Set<string>): string => {
  if (!taken.has(base)) {
    return base;
  }
  let i = 1;
  while (taken.has(`${base} (${i})`)) {
    i++;
  }
  return `${base} (${i})`;
};
