import { LocalStorageManager } from "./localStorage";
import type { UserMedication, UserCondition } from "@shared/schema";
import { MEDICATION_REFERENCE } from "@shared/schema";
import { nanoid } from "nanoid";

const MIGRATION_FLAG_KEY = "weatherflare_medication_migration_complete";

export function isMedicationMigrationComplete(): boolean {
  return localStorage.getItem(MIGRATION_FLAG_KEY) === "true";
}

export function setMedicationMigrationComplete(): void {
  localStorage.setItem(MIGRATION_FLAG_KEY, "true");
}

export function migrateMedicationsToProfile(): void {
  if (isMedicationMigrationComplete()) {
    return;
  }

  const conditions = LocalStorageManager.getUserConditions();
  const userId = "user-1";
  const medicationMap = new Map<string, UserMedication>();

  conditions.forEach((condition) => {
    condition.medications?.forEach((conditionMed) => {
      const medicationId = conditionMed.medicationId;
      if (!medicationMap.has(medicationId)) {
        const refData = MEDICATION_REFERENCE.find(
          (ref) => ref.name.toLowerCase() === medicationId.toLowerCase()
        );

        const userMed: UserMedication = {
          id: `med-${nanoid(10)}`,
          userId,
          name: medicationId,
          dosage: conditionMed.dosage,
          frequency: conditionMed.frequency,
          conditionIds: [condition.id],
          photosensitivity: refData?.photosensitivity || false,
          category: refData?.category,
          notes: "",
          createdAt: new Date().toISOString(),
        };

        medicationMap.set(medicationId, userMed);
      } else {
        const existingMed = medicationMap.get(medicationId)!;
        if (!existingMed.conditionIds.includes(condition.id)) {
          existingMed.conditionIds.push(condition.id);
        }
      }
    });
  });

  const newMedications = Array.from(medicationMap.values());
  LocalStorageManager.setUserMedications(newMedications);

  setMedicationMigrationComplete();
}
