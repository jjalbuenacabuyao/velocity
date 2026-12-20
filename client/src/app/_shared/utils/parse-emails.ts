export function parseEmails(text: string): string[] {
  const addresses = text.toLowerCase().split(/[\s,;]+/);

  return [...new Set(addresses.filter(Boolean))];
}
