import {
  expandCalendarOccurrences,
  normalizeTimeHHMM,
  type RecurrenceRuleInput,
  type CalendarExceptionInput
} from "@/lib/calendar/recurrence";

export type RotationMode = "alternating" | "random" | "manual";

export type GeneratorFunctionReq = {
  functionId: string;
  functionName: string;
  requiredCount: number;
  optional: boolean;
};

export type GeneratorGroup = {
  id: string;
  name: string;
  active: boolean;
  requirements: GeneratorFunctionReq[];
};

export type GeneratorMemberFunction = {
  functionId: string;
  functionName: string;
  isPrimary: boolean;
};

export type GeneratorMember = {
  id: string;
  fullName: string;
  status: "active" | "inactive" | "unavailable";
  active: boolean;
  groupIds: string[];
  functions: GeneratorMemberFunction[];
};

export type GeneratorUnavailability = {
  memberId: string;
  startDate: string;
  endDate: string;
  reason: string | null;
};

export type GeneratorExistingAssignment = {
  serviceDate: string;
  startsAt: string | null;
  memberId: string;
};

export type GeneratorHymn = {
  id: string;
  title: string;
  hymnalNumber: string | null;
  musicalKey: string | null;
  category?: string | null;
};

export type PreviewAssignmentItem = {
  memberId: string;
  memberName: string;
  functionId: string;
  functionName: string;
  sourceGroupId: string | null;
  sourceGroupName: string | null;
  isLoan: boolean;
};

export type PreviewHymnItem = {
  hymnId: string;
  position: number;
  title: string;
  hymnalNumber: string | null;
  musicalKey: string | null;
};

export type PreviewServiceDraft = {
  tempKey: string;
  selected: boolean;
  recurrenceRuleId: string | null;
  date: string;
  startsAt: string;
  title: string;
  groupId: string | null;
  groupName: string | null;
  defaultHymnCount: number;
  rotationMode: RotationMode;
  notes: string | null;
  assignments: PreviewAssignmentItem[];
  hymns: PreviewHymnItem[];
  warnings: string[];
};

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function buildSchedulePreview(params: {
  startDate: string;
  endDate: string;
  selectedDaysOfWeek?: number[];
  rotationMode: RotationMode;
  participatingGroupIds: string[];
  allowCrossGroupLoan: boolean;
  preventTimeConflicts: boolean;
  suggestHymns: boolean;
  rules: RecurrenceRuleInput[];
  exceptions: CalendarExceptionInput[];
  groups: GeneratorGroup[];
  members: GeneratorMember[];
  unavailabilities: GeneratorUnavailability[];
  existingServicesKeys: Set<string>;
  existingAssignments: GeneratorExistingAssignment[];
  recentMemberCounts: Record<string, number>;
  hymnsCatalog: GeneratorHymn[];
}): PreviewServiceDraft[] {
  const {
    startDate,
    endDate,
    selectedDaysOfWeek,
    rotationMode,
    participatingGroupIds,
    allowCrossGroupLoan,
    preventTimeConflicts,
    suggestHymns,
    rules,
    exceptions,
    groups,
    members,
    unavailabilities,
    existingServicesKeys,
    existingAssignments,
    recentMemberCounts,
    hymnsCatalog
  } = params;

  const occurrences = expandCalendarOccurrences({
    startDate,
    endDate,
    rules,
    exceptions,
    selectedDaysOfWeek
  });

  const groupMap = new Map(groups.map((g) => [g.id, g]));
  const eligibleGroups = participatingGroupIds
    .map((id) => groupMap.get(id))
    .filter((g): g is GeneratorGroup => Boolean(g && g.active));

  const activeMembers = members.filter((m) => m.active && m.status === "active");

  // Controle de carga de participação por integrante
  const usageCounter = new Map<string, number>(
    Object.entries(recentMemberCounts)
  );

  // Controle de conflitos de horário (YYYY-MM-DD|HH:MM|memberId)
  const busySlots = new Set<string>();
  for (const ea of existingAssignments) {
    if (ea.memberId) {
      busySlots.add(`${ea.serviceDate}|${normalizeTimeHHMM(ea.startsAt)}|${ea.memberId}`);
    }
  }

  let alternatingIndex = 0;
  let randomBag: GeneratorGroup[] = [];
  let lastRandomGroupId: string | null = null;
  let hymnCursor = 0;
  // Monta a fila de hinos: embaralha cada categoria e intercala
  // (ex.: Pentecostal, Worship, Outro, Pentecostal...). Assim cada culto mistura
  // as categorias e TODOS os hinos do repertório são usados antes de algum repetir.
  const shuffle = <T,>(list: T[]): T[] => {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };
  const buckets = new Map<string, GeneratorHymn[]>();
  for (const hymn of hymnsCatalog) {
    const key = (hymn.category ?? "").trim().toLowerCase() || "sem-categoria";
    buckets.set(key, [...(buckets.get(key) ?? []), hymn]);
  }
  const queues = shuffle(Array.from(buckets.values())).map((b) => shuffle(b));
  const shuffledHymns: GeneratorHymn[] = [];
  while (queues.some((q) => q.length > 0)) {
    for (const q of queues) {
      const next = q.shift();
      if (next) shuffledHymns.push(next);
    }
  }

  const previews: PreviewServiceDraft[] = [];

  for (let idx = 0; idx < occurrences.length; idx++) {
    const occ = occurrences[idx];
    const normTime = normalizeTimeHHMM(occ.startsAt);
    const warnings: string[] = [];

    const duplicateKey = `${occ.date}|${normTime}|${occ.title.toLowerCase()}`;
    if (existingServicesKeys.has(duplicateKey)) {
      warnings.push("Já existe um culto cadastrado com este mesmo título, data e horário.");
    }

    // Determinar o grupo da ocorrência
    let chosenGroup: GeneratorGroup | null = null;

    if (occ.defaultGroupId && groupMap.has(occ.defaultGroupId)) {
      chosenGroup = groupMap.get(occ.defaultGroupId) ?? null;
    } else if (rotationMode === "alternating" && eligibleGroups.length > 0) {
      chosenGroup = eligibleGroups[alternatingIndex % eligibleGroups.length];
      alternatingIndex += 1;
    } else if (rotationMode === "random" && eligibleGroups.length > 0) {
      if (randomBag.length === 0) {
        randomBag = shuffleArray(eligibleGroups);
        if (
          randomBag.length > 1 &&
          lastRandomGroupId &&
          randomBag[0].id === lastRandomGroupId
        ) {
          const first = randomBag.shift()!;
          randomBag.push(first);
        }
      }
      chosenGroup = randomBag.shift() ?? null;
      lastRandomGroupId = chosenGroup?.id ?? null;
    }

    const assignments: PreviewAssignmentItem[] = [];
    const usedMembersInService = new Set<string>();

    const isMemberAvailable = (member: GeneratorMember, functionId: string) => {
      if (usedMembersInService.has(member.id)) return false;
      if (!member.functions.some((f) => f.functionId === functionId)) return false;

      const blockedByDate = unavailabilities.some(
        (u) =>
          u.memberId === member.id &&
          u.startDate <= occ.date &&
          u.endDate >= occ.date
      );
      if (blockedByDate) return false;

      if (
        preventTimeConflicts &&
        busySlots.has(`${occ.date}|${normTime}|${member.id}`)
      ) {
        return false;
      }

      return true;
    };

    const sortCandidates = (list: GeneratorMember[], functionId: string) => {
      return [...list].sort((a, b) => {
        const countA = usageCounter.get(a.id) ?? 0;
        const countB = usageCounter.get(b.id) ?? 0;
        if (countA !== countB) return countA - countB;

        const primA = a.functions.find((f) => f.functionId === functionId)?.isPrimary ? 0 : 1;
        const primB = b.functions.find((f) => f.functionId === functionId)?.isPrimary ? 0 : 1;
        if (primA !== primB) return primA - primB;

        return a.fullName.localeCompare(b.fullName, "pt-BR");
      });
    };

    if (!chosenGroup) {
      if (rotationMode !== "manual" && eligibleGroups.length === 0) {
        warnings.push("Nenhum grupo ativo foi selecionado para o rodízio.");
      } else {
        warnings.push("Sem grupo definido automaticamente (montagem manual).");
      }
    } else {
      const reqs = chosenGroup.requirements.filter((r) => r.requiredCount > 0);

      if (reqs.length > 0) {
        for (const req of reqs) {
          for (let slot = 0; slot < req.requiredCount; slot++) {
            const ownCandidates = sortCandidates(
              activeMembers.filter(
                (m) =>
                  m.groupIds.includes(chosenGroup!.id) &&
                  isMemberAvailable(m, req.functionId)
              ),
              req.functionId
            );

            if (ownCandidates.length > 0) {
              const picked = ownCandidates[0];
              usedMembersInService.add(picked.id);
              usageCounter.set(picked.id, (usageCounter.get(picked.id) ?? 0) + 1);
              busySlots.add(`${occ.date}|${normTime}|${picked.id}`);

              assignments.push({
                memberId: picked.id,
                memberName: picked.fullName,
                functionId: req.functionId,
                functionName: req.functionName,
                sourceGroupId: chosenGroup.id,
                sourceGroupName: chosenGroup.name,
                isLoan: false
              });
            } else if (allowCrossGroupLoan) {
              const loanCandidates = sortCandidates(
                activeMembers.filter(
                  (m) =>
                    !m.groupIds.includes(chosenGroup!.id) &&
                    isMemberAvailable(m, req.functionId)
                ),
                req.functionId
              );

              if (loanCandidates.length > 0) {
                const picked = loanCandidates[0];
                const originGroupId = picked.groupIds[0] ?? null;
                const originGroupName = originGroupId
                  ? groupMap.get(originGroupId)?.name ?? "Outro grupo"
                  : "Sem grupo fixo";

                usedMembersInService.add(picked.id);
                usageCounter.set(picked.id, (usageCounter.get(picked.id) ?? 0) + 1);
                busySlots.add(`${occ.date}|${normTime}|${picked.id}`);

                assignments.push({
                  memberId: picked.id,
                  memberName: picked.fullName,
                  functionId: req.functionId,
                  functionName: req.functionName,
                  sourceGroupId: originGroupId,
                  sourceGroupName: originGroupName,
                  isLoan: true
                });

                warnings.push(
                  `Empréstimo: ${picked.fullName} (${originGroupName}) escalado em ${req.functionName}.`
                );
              } else if (!req.optional) {
                warnings.push(
                  `Vaga em aberto: nenhum integrante disponível para ${req.functionName}.`
                );
              }
            } else if (!req.optional) {
              warnings.push(
                `Vaga em aberto: falta integrante disponível no grupo para ${req.functionName}.`
              );
            }
          }
        }
      } else {
        // Grupo sem requisitos por função configurados: escala integrantes disponíveis do grupo em suas funções principais
        const groupMembers = activeMembers.filter((m) =>
          m.groupIds.includes(chosenGroup!.id)
        );

        for (const member of groupMembers) {
          const primaryFn =
            member.functions.find((f) => f.isPrimary) ?? member.functions[0];
          if (!primaryFn) continue;
          if (!isMemberAvailable(member, primaryFn.functionId)) continue;

          usedMembersInService.add(member.id);
          usageCounter.set(member.id, (usageCounter.get(member.id) ?? 0) + 1);
          busySlots.add(`${occ.date}|${normTime}|${member.id}`);

          assignments.push({
            memberId: member.id,
            memberName: member.fullName,
            functionId: primaryFn.functionId,
            functionName: primaryFn.functionName,
            sourceGroupId: chosenGroup.id,
            sourceGroupName: chosenGroup.name,
            isLoan: false
          });
        }

        if (assignments.length === 0) {
          warnings.push(
            "Nenhum integrante disponível encontrado neste grupo para esta data."
          );
        }
      }
    }

    const hymns: PreviewHymnItem[] = [];
    if (suggestHymns && occ.defaultHymnCount > 0 && hymnsCatalog.length > 0) {
      const countToPick = Math.min(occ.defaultHymnCount, hymnsCatalog.length);
      for (let h = 0; h < countToPick; h++) {
        const chosenHymn = shuffledHymns[hymnCursor % shuffledHymns.length];
        hymnCursor += 1;
        hymns.push({
          hymnId: chosenHymn.id,
          position: h + 1,
          title: chosenHymn.title,
          hymnalNumber: chosenHymn.hymnalNumber,
          musicalKey: chosenHymn.musicalKey
        });
      }
    }

    previews.push({
      tempKey: `${occ.date}-${normTime}-${idx}`,
      selected: !existingServicesKeys.has(duplicateKey),
      recurrenceRuleId: occ.recurrenceRuleId,
      date: occ.date,
      startsAt: normTime,
      title: occ.title,
      groupId: chosenGroup?.id ?? null,
      groupName: chosenGroup?.name ?? null,
      defaultHymnCount: occ.defaultHymnCount,
      rotationMode,
      notes: occ.notes,
      assignments,
      hymns,
      warnings
    });
  }

  return previews;
}