export const WEEKDAY_NAMES: Record<number, string> = {
  0: "Domingo",
  1: "Segunda-feira",
  2: "Terça-feira",
  3: "Quarta-feira",
  4: "Quinta-feira",
  5: "Sexta-feira",
  6: "Sábado"
};

export const NTH_WEEKDAY_LABELS: Record<number, string> = {
  1: "1º do mês",
  2: "2º do mês",
  3: "3º do mês",
  4: "4º do mês",
  5: "5º do mês"
};

export type RecurrenceRuleInput = {
  id: string;
  title: string;
  dayOfWeek: number;
  nthWeekday: number | null;
  startsAt: string;
  defaultGroupId: string | null;
  defaultHymnCount: number;
  active: boolean;
  validFrom: string | null;
  validUntil: string | null;
  notes: string | null;
};

export type CalendarExceptionInput = {
  id: string;
  recurrenceRuleId: string | null;
  exceptionDate: string;
  startsAt: string | null;
  exceptionType: "skip" | "special_service" | "reschedule";
  title: string | null;
  reason: string | null;
  notes: string | null;
};

export type ProjectedServiceOccurrence = {
  date: string;
  startsAt: string;
  title: string;
  recurrenceRuleId: string | null;
  defaultGroupId: string | null;
  defaultHymnCount: number;
  notes: string | null;
  source: "recurrence" | "special_exception";
};

export function parseIsoDateUTC(isoDate: string): Date {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1));
}

/** Data de HOJE no horário de Brasília (AAAA-MM-DD), não importa o fuso do servidor. */
export function todayIsoBR(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());
}

export function toIsoDateUTC(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatDateBR(isoDate: string): string {
  const [y, m, d] = isoDate.split("-");
  if (!y || !m || !d) return isoDate;
  return `${d}/${m}/${y}`;
}

export function getWeekdayNameFromIso(isoDate: string): string {
  const dt = parseIsoDateUTC(isoDate);
  return WEEKDAY_NAMES[dt.getUTCDay()] ?? "";
}

export function getNthWeekdayOfMonth(date: Date): number {
  const dayOfMonth = date.getUTCDate();
  return Math.floor((dayOfMonth - 1) / 7) + 1;
}

export function normalizeTimeHHMM(rawTime: string | null | undefined): string {
  if (!rawTime) return "19:30";
  return rawTime.slice(0, 5);
}

export function expandCalendarOccurrences(params: {
  startDate: string;
  endDate: string;
  rules: RecurrenceRuleInput[];
  exceptions: CalendarExceptionInput[];
  selectedDaysOfWeek?: number[];
}): ProjectedServiceOccurrence[] {
  const { startDate, endDate, rules, exceptions, selectedDaysOfWeek } = params;
  const start = parseIsoDateUTC(startDate);
  const end = parseIsoDateUTC(endDate);

  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return [];
  }

  const dayFilter =
    selectedDaysOfWeek && selectedDaysOfWeek.length > 0
      ? new Set(selectedDaysOfWeek)
      : null;

  const activeRules = rules.filter((r) => r.active);
  const results: ProjectedServiceOccurrence[] = [];

  for (
    let cursor = new Date(start.getTime());
    cursor <= end;
    cursor.setUTCDate(cursor.getUTCDate() + 1)
  ) {
    const iso = toIsoDateUTC(cursor);
    const weekday = cursor.getUTCDay();
    const nth = getNthWeekdayOfMonth(cursor);

    if (dayFilter && !dayFilter.has(weekday)) {
      continue;
    }

    const dayExceptions = exceptions.filter((ex) => ex.exceptionDate === iso);
    const globalSkip = dayExceptions.some(
      (ex) =>
        (ex.exceptionType === "skip" || ex.exceptionType === "reschedule") &&
        !ex.recurrenceRuleId
    );

    if (!globalSkip) {
      for (const rule of activeRules) {
        if (rule.dayOfWeek !== weekday) continue;
        if (rule.nthWeekday !== null && rule.nthWeekday !== nth) continue;
        if (rule.validFrom && iso < rule.validFrom) continue;
        if (rule.validUntil && iso > rule.validUntil) continue;

        const ruleSkipped = dayExceptions.some(
          (ex) =>
            (ex.exceptionType === "skip" || ex.exceptionType === "reschedule") &&
            ex.recurrenceRuleId === rule.id
        );
        if (ruleSkipped) continue;

        results.push({
          date: iso,
          startsAt: normalizeTimeHHMM(rule.startsAt),
          title: rule.title,
          recurrenceRuleId: rule.id,
          defaultGroupId: rule.defaultGroupId,
          defaultHymnCount: rule.defaultHymnCount,
          notes: rule.notes,
          source: "recurrence"
        });
      }
    }

    for (const ex of dayExceptions) {
      if (ex.exceptionType === "special_service") {
        results.push({
          date: iso,
          startsAt: normalizeTimeHHMM(ex.startsAt ?? "19:30"),
          title: ex.title?.trim() || "Culto Especial",
          recurrenceRuleId: ex.recurrenceRuleId,
          defaultGroupId: null,
          defaultHymnCount: 2,
          notes: ex.notes ?? ex.reason,
          source: "special_exception"
        });
      }
    }
  }

  return results.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.startsAt.localeCompare(b.startsAt);
  });
}