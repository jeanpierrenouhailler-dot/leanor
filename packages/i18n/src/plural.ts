/**
 * A counted text may hold its forms separated by "|": "one|other", where "one"
 * is for exactly 1, or "zero|one|other" when 0 takes the singular, as in French
 * ("0 erreur"). A text without "|" is the same for every count.
 */
export function pluralForm(template: string, count: number): string {
  const forms = template.split('|');
  if (forms.length === 3) return forms[count === 0 ? 0 : count === 1 ? 1 : 2]!;
  if (forms.length === 2) return forms[count === 1 ? 0 : 1]!;
  return template;
}

/** Fills {name} placeholders; a numeric {count} also picks the plural form. */
export function fill(template: string, values: Record<string, string | number>): string {
  const count = values.count;
  const chosen = typeof count === 'number' ? pluralForm(template, count) : template;
  return chosen.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? `{${key}}`));
}
