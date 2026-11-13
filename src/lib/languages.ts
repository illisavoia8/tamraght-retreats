export const CATALOGUE_LANGUAGES = [
  { value: "English", aliases: ["English", "en", "EN", "eng"] },
  { value: "French", aliases: ["French", "fr", "FR", "fra", "francais", "français"] },
  { value: "Italian", aliases: ["Italian", "it", "IT", "ita"] },
  { value: "Arabic", aliases: ["Arabic", "ar", "AR", "ara"] },
  { value: "Spanish", aliases: ["Spanish", "es", "ES", "spa"] },
] as const;

export function languageAliases(value?: string) {
  if (!value) return [];
  const match = CATALOGUE_LANGUAGES.find(
    (item) =>
      item.value.toLowerCase() === value.toLowerCase() ||
      item.aliases.some((alias) => alias.toLowerCase() === value.toLowerCase()),
  );
  return match ? [...match.aliases] : [value];
}

export function displayLanguages(values: string[]) {
  return values
    .map((value) => {
      const match = CATALOGUE_LANGUAGES.find((item) =>
        item.aliases.some((alias) => alias.toLowerCase() === value.toLowerCase()),
      );
      return match?.value ?? value;
    })
    .filter(Boolean);
}
