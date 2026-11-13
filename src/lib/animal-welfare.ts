export const ANIMAL_WELFARE_VERSION = "2026-11-05-v1";

export const ANIMAL_WELFARE_STATEMENTS = [
  "This programme does not involve animal exploitation.",
  "This programme does not use animals for entertainment.",
  "This programme does not include abusive riding or animal transport.",
  "This programme does not include captive animal attractions.",
  "This programme avoids harm to animals that can reasonably be avoided.",
] as const;

export function welfareBadgeVisible(status?: string | null) {
  return status === "APPROVED";
}
