// Khối học lấy từ đầu tên lớp: "7A2" -> 7, "10A1" -> 10. Khớp cột grade trong db/schema.sql.
export const GRADE_PREFIX = /^(1[0-2]|[1-9])(?![0-9])/;

export function gradeOf(className: string): number | null {
  const m = GRADE_PREFIX.exec(className);
  return m ? Number(m[1]) : null;
}

export const LEVELS = [
  { key: "tieu-hoc", label: "Tiểu học", grades: [1, 2, 3, 4, 5] },
  { key: "thcs", label: "THCS", grades: [6, 7, 8, 9] },
  { key: "thpt", label: "THPT", grades: [10, 11, 12] },
] as const;

export type Level = (typeof LEVELS)[number];
export type LevelKey = Level["key"];

export function levelOf(grade: number): Level | undefined {
  return LEVELS.find((l) => (l.grades as readonly number[]).includes(grade));
}

export function isLevelKey(value: string): value is LevelKey {
  return LEVELS.some((l) => l.key === value);
}
