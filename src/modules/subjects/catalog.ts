export type Subject = {
  id: string;
  name: string;
  institutionId: string;
  color: string;
  active: boolean;
  revision: number;
  groups: Record<string, string[]>;
};

export function normalizeName(name: string) {
  return name.trim().replace(/\s+/g, " ").toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}
