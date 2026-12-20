const normalize = (name: string) => name.trim().toLowerCase();

export function isNameTaken(name: string, existing: { name: string }[]) {
  const wanted = normalize(name);

  return existing.some((item) => normalize(item.name) === wanted);
}
