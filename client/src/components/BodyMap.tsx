import { useState, useCallback, useEffect, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Circle, Square, Triangle, Check, RotateCcw } from "lucide-react";
import { DEFAULT_SYMPTOMS, type MedicalCondition } from "@shared/schema";
import { LocalStorageManager } from "@/lib/localStorage";

type BodyView = "front" | "back";

type SeverityLevel = "good" | "bearable" | "tricky";

interface BodyAreaState {
  severity: SeverityLevel;
  symptomIds: string[];
}

interface BodyMapSelection {
  areaId: string;
  areaName: string;
  severity: SeverityLevel;
  symptomId: string;
  symptomName: string;
  symptomIds: string[];
}

interface BodyMapProps {
  onSelectionsChange: (selections: BodyMapSelection[]) => void;
  initialSelections?: BodyMapSelection[];
}

interface BodyAreaConfig {
  id: string;
  name: string;
  defaultSymptom: string;
  path: string;
  labelX: number;
  labelY: number;
  labelSide: "left" | "right" | "center";
  anchorX: number;
  anchorY: number;
}

// ─── Friendly, rounded body paths ────────────────────────────────────────────
// All paths use curves (C/Q/S) for a soft "paper doll" look.
// Coordinate system: body centered around x=180, viewBox 40 0 280 710

const FRONT_BODY_AREAS: BodyAreaConfig[] = [
  {
    id: "head",
    name: "Head",
    defaultSymptom: "headache",
    path: "M180 12 C215 12 242 42 242 78 C242 114 215 134 180 134 C145 134 118 114 118 78 C118 42 145 12 180 12 Z",
    labelX: 180, labelY: 78, labelSide: "center", anchorX: 180, anchorY: 78,
  },
  {
    id: "neck",
    name: "Neck",
    defaultSymptom: "stiffness",
    path: "M160 134 C165 134 195 134 200 134 Q206 146 204 158 Q180 162 156 158 Q154 146 160 134 Z",
    labelX: 180, labelY: 148, labelSide: "center", anchorX: 180, anchorY: 148,
  },
  {
    id: "left-shoulder",
    name: "L Shoulder",
    defaultSymptom: "joint-pain",
    path: "M118 158 Q90 158 68 180 Q58 195 58 214 L110 206 Q118 182 118 158 Z",
    labelX: 88, labelY: 186, labelSide: "left", anchorX: 88, anchorY: 186,
  },
  {
    id: "right-shoulder",
    name: "R Shoulder",
    defaultSymptom: "joint-pain",
    path: "M242 158 Q270 158 292 180 Q302 195 302 214 L250 206 Q242 182 242 158 Z",
    labelX: 272, labelY: 186, labelSide: "right", anchorX: 272, anchorY: 186,
  },
  {
    id: "chest",
    name: "Chest",
    defaultSymptom: "chest-tightness",
    path: "M118 158 Q118 182 110 206 L115 232 Q148 240 180 242 Q212 240 245 232 L250 206 Q242 182 242 158 Q212 152 180 152 Q148 152 118 158 Z",
    labelX: 180, labelY: 196, labelSide: "center", anchorX: 180, anchorY: 196,
  },
  {
    id: "left-arm",
    name: "L Arm",
    defaultSymptom: "muscle-pain",
    path: "M58 214 Q52 250 48 286 Q44 322 48 354 L90 354 Q96 318 98 282 Q100 246 110 206 Z",
    labelX: 74, labelY: 280, labelSide: "left", anchorX: 74, anchorY: 280,
  },
  {
    id: "right-arm",
    name: "R Arm",
    defaultSymptom: "muscle-pain",
    path: "M302 214 Q308 250 312 286 Q316 322 312 354 L270 354 Q264 318 262 282 Q260 246 250 206 Z",
    labelX: 286, labelY: 280, labelSide: "right", anchorX: 286, anchorY: 280,
  },
  {
    id: "abdomen",
    name: "Abdomen",
    defaultSymptom: "muscle-pain",
    path: "M115 232 Q148 240 180 242 Q212 240 245 232 Q250 268 248 304 Q244 336 240 348 Q210 356 180 356 Q150 356 120 348 Q116 336 112 304 Q110 268 115 232 Z",
    labelX: 180, labelY: 290, labelSide: "center", anchorX: 180, anchorY: 290,
  },
  {
    id: "left-hand",
    name: "L Hand",
    defaultSymptom: "joint-pain",
    path: "M48 354 Q42 380 38 400 Q34 424 40 440 Q56 448 76 440 Q88 424 90 400 Q92 378 90 354 Z",
    labelX: 64, labelY: 400, labelSide: "left", anchorX: 64, anchorY: 400,
  },
  {
    id: "right-hand",
    name: "R Hand",
    defaultSymptom: "joint-pain",
    path: "M312 354 Q318 380 322 400 Q326 424 320 440 Q304 448 284 440 Q272 424 270 400 Q268 378 270 354 Z",
    labelX: 296, labelY: 400, labelSide: "right", anchorX: 296, anchorY: 400,
  },
  {
    id: "left-hip",
    name: "L Hip",
    defaultSymptom: "joint-pain",
    path: "M120 348 Q150 356 180 356 L178 404 Q156 406 134 402 Q124 380 120 348 Z",
    labelX: 148, labelY: 376, labelSide: "left", anchorX: 148, anchorY: 376,
  },
  {
    id: "right-hip",
    name: "R Hip",
    defaultSymptom: "joint-pain",
    path: "M240 348 Q210 356 180 356 L182 404 Q204 406 226 402 Q236 380 240 348 Z",
    labelX: 212, labelY: 376, labelSide: "right", anchorX: 212, anchorY: 376,
  },
  {
    id: "left-thigh",
    name: "L Thigh",
    defaultSymptom: "muscle-pain",
    path: "M134 402 Q156 406 178 404 Q174 440 170 476 Q168 498 166 510 L140 510 Q138 476 136 440 Q134 420 134 402 Z",
    labelX: 154, labelY: 456, labelSide: "left", anchorX: 154, anchorY: 456,
  },
  {
    id: "right-thigh",
    name: "R Thigh",
    defaultSymptom: "muscle-pain",
    path: "M226 402 Q204 406 182 404 Q186 440 190 476 Q192 498 194 510 L220 510 Q222 476 224 440 Q226 420 226 402 Z",
    labelX: 206, labelY: 456, labelSide: "right", anchorX: 206, anchorY: 456,
  },
  {
    id: "left-knee",
    name: "L Knee",
    defaultSymptom: "joint-pain",
    path: "M140 510 L166 510 Q170 530 168 552 Q164 558 138 558 Q136 536 140 510 Z",
    labelX: 152, labelY: 534, labelSide: "left", anchorX: 152, anchorY: 534,
  },
  {
    id: "right-knee",
    name: "R Knee",
    defaultSymptom: "joint-pain",
    path: "M220 510 L194 510 Q190 530 192 552 Q196 558 222 558 Q224 536 220 510 Z",
    labelX: 208, labelY: 534, labelSide: "right", anchorX: 208, anchorY: 534,
  },
  {
    id: "left-calf",
    name: "L Calf",
    defaultSymptom: "muscle-pain",
    path: "M138 558 Q164 558 168 552 Q170 588 168 624 Q166 648 164 656 L142 656 Q140 648 138 624 Q134 588 138 558 Z",
    labelX: 152, labelY: 608, labelSide: "left", anchorX: 152, anchorY: 608,
  },
  {
    id: "right-calf",
    name: "R Calf",
    defaultSymptom: "muscle-pain",
    path: "M222 558 Q196 558 192 552 Q190 588 192 624 Q194 648 196 656 L218 656 Q220 648 222 624 Q226 588 222 558 Z",
    labelX: 208, labelY: 608, labelSide: "right", anchorX: 208, anchorY: 608,
  },
  {
    id: "left-foot",
    name: "L Foot",
    defaultSymptom: "joint-pain",
    path: "M142 656 L164 656 Q170 674 168 688 Q162 700 132 700 Q120 694 126 674 Q130 664 142 656 Z",
    labelX: 148, labelY: 680, labelSide: "left", anchorX: 148, anchorY: 680,
  },
  {
    id: "right-foot",
    name: "R Foot",
    defaultSymptom: "joint-pain",
    path: "M218 656 L196 656 Q190 674 192 688 Q198 700 228 700 Q240 694 234 674 Q230 664 218 656 Z",
    labelX: 212, labelY: 680, labelSide: "right", anchorX: 212, anchorY: 680,
  },
];

const BACK_BODY_AREAS: BodyAreaConfig[] = [
  {
    id: "head-back",
    name: "Head",
    defaultSymptom: "headache",
    path: "M180 12 C215 12 242 42 242 78 C242 114 215 134 180 134 C145 134 118 114 118 78 C118 42 145 12 180 12 Z",
    labelX: 180, labelY: 78, labelSide: "center", anchorX: 180, anchorY: 78,
  },
  {
    id: "neck-back",
    name: "Neck",
    defaultSymptom: "stiffness",
    path: "M160 134 C165 134 195 134 200 134 Q206 146 204 158 Q180 162 156 158 Q154 146 160 134 Z",
    labelX: 180, labelY: 148, labelSide: "center", anchorX: 180, anchorY: 148,
  },
  {
    id: "left-shoulder-back",
    name: "L Shoulder",
    defaultSymptom: "joint-pain",
    path: "M118 158 Q90 158 68 180 Q58 195 58 214 L110 206 Q118 182 118 158 Z",
    labelX: 88, labelY: 186, labelSide: "left", anchorX: 88, anchorY: 186,
  },
  {
    id: "right-shoulder-back",
    name: "R Shoulder",
    defaultSymptom: "joint-pain",
    path: "M242 158 Q270 158 292 180 Q302 195 302 214 L250 206 Q242 182 242 158 Z",
    labelX: 272, labelY: 186, labelSide: "right", anchorX: 272, anchorY: 186,
  },
  {
    id: "upper-back",
    name: "Upper Back",
    defaultSymptom: "muscle-pain",
    path: "M118 158 Q118 182 110 206 L115 232 Q148 240 180 242 Q212 240 245 232 L250 206 Q242 182 242 158 Q212 152 180 152 Q148 152 118 158 Z",
    labelX: 180, labelY: 196, labelSide: "center", anchorX: 180, anchorY: 196,
  },
  {
    id: "lower-back",
    name: "Lower Back",
    defaultSymptom: "muscle-pain",
    path: "M115 232 Q148 240 180 242 Q212 240 245 232 Q250 268 248 304 Q244 336 240 348 Q210 356 180 356 Q150 356 120 348 Q116 336 112 304 Q110 268 115 232 Z",
    labelX: 180, labelY: 290, labelSide: "center", anchorX: 180, anchorY: 290,
  },
  {
    id: "left-arm-back",
    name: "L Arm",
    defaultSymptom: "muscle-pain",
    path: "M58 214 Q52 250 48 286 Q44 322 48 354 L90 354 Q96 318 98 282 Q100 246 110 206 Z",
    labelX: 74, labelY: 280, labelSide: "left", anchorX: 74, anchorY: 280,
  },
  {
    id: "right-arm-back",
    name: "R Arm",
    defaultSymptom: "muscle-pain",
    path: "M302 214 Q308 250 312 286 Q316 322 312 354 L270 354 Q264 318 262 282 Q260 246 250 206 Z",
    labelX: 286, labelY: 280, labelSide: "right", anchorX: 286, anchorY: 280,
  },
  {
    id: "left-hand-back",
    name: "L Hand",
    defaultSymptom: "joint-pain",
    path: "M48 354 Q42 380 38 400 Q34 424 40 440 Q56 448 76 440 Q88 424 90 400 Q92 378 90 354 Z",
    labelX: 64, labelY: 400, labelSide: "left", anchorX: 64, anchorY: 400,
  },
  {
    id: "right-hand-back",
    name: "R Hand",
    defaultSymptom: "joint-pain",
    path: "M312 354 Q318 380 322 400 Q326 424 320 440 Q304 448 284 440 Q272 424 270 400 Q268 378 270 354 Z",
    labelX: 296, labelY: 400, labelSide: "right", anchorX: 296, anchorY: 400,
  },
  {
    id: "left-glute",
    name: "L Glute",
    defaultSymptom: "muscle-pain",
    path: "M120 348 Q150 356 180 356 L178 404 Q156 406 134 402 Q124 380 120 348 Z",
    labelX: 148, labelY: 376, labelSide: "left", anchorX: 148, anchorY: 376,
  },
  {
    id: "right-glute",
    name: "R Glute",
    defaultSymptom: "muscle-pain",
    path: "M240 348 Q210 356 180 356 L182 404 Q204 406 226 402 Q236 380 240 348 Z",
    labelX: 212, labelY: 376, labelSide: "right", anchorX: 212, anchorY: 376,
  },
  {
    id: "left-hamstring",
    name: "L Hamstring",
    defaultSymptom: "muscle-pain",
    path: "M134 402 Q156 406 178 404 Q174 440 170 476 Q168 498 166 510 L140 510 Q138 476 136 440 Q134 420 134 402 Z",
    labelX: 154, labelY: 456, labelSide: "left", anchorX: 154, anchorY: 456,
  },
  {
    id: "right-hamstring",
    name: "R Hamstring",
    defaultSymptom: "muscle-pain",
    path: "M226 402 Q204 406 182 404 Q186 440 190 476 Q192 498 194 510 L220 510 Q222 476 224 440 Q226 420 226 402 Z",
    labelX: 206, labelY: 456, labelSide: "right", anchorX: 206, anchorY: 456,
  },
  {
    id: "left-knee-back",
    name: "L Knee",
    defaultSymptom: "joint-pain",
    path: "M140 510 L166 510 Q170 530 168 552 Q164 558 138 558 Q136 536 140 510 Z",
    labelX: 152, labelY: 534, labelSide: "left", anchorX: 152, anchorY: 534,
  },
  {
    id: "right-knee-back",
    name: "R Knee",
    defaultSymptom: "joint-pain",
    path: "M220 510 L194 510 Q190 530 192 552 Q196 558 222 558 Q224 536 220 510 Z",
    labelX: 208, labelY: 534, labelSide: "right", anchorX: 208, anchorY: 534,
  },
  {
    id: "left-calf-back",
    name: "L Calf",
    defaultSymptom: "muscle-pain",
    path: "M138 558 Q164 558 168 552 Q170 588 168 624 Q166 648 164 656 L142 656 Q140 648 138 624 Q134 588 138 558 Z",
    labelX: 152, labelY: 608, labelSide: "left", anchorX: 152, anchorY: 608,
  },
  {
    id: "right-calf-back",
    name: "R Calf",
    defaultSymptom: "muscle-pain",
    path: "M222 558 Q196 558 192 552 Q190 588 192 624 Q194 648 196 656 L218 656 Q220 648 222 624 Q226 588 222 558 Z",
    labelX: 208, labelY: 608, labelSide: "right", anchorX: 208, anchorY: 608,
  },
  {
    id: "left-heel",
    name: "L Heel",
    defaultSymptom: "joint-pain",
    path: "M142 656 L164 656 Q170 674 168 688 Q162 700 132 700 Q120 694 126 674 Q130 664 142 656 Z",
    labelX: 148, labelY: 680, labelSide: "left", anchorX: 148, anchorY: 680,
  },
  {
    id: "right-heel",
    name: "R Heel",
    defaultSymptom: "joint-pain",
    path: "M218 656 L196 656 Q190 674 192 688 Q198 700 228 700 Q240 694 234 674 Q230 664 218 656 Z",
    labelX: 212, labelY: 680, labelSide: "right", anchorX: 212, anchorY: 680,
  },
];

const ALL_BODY_AREAS = [...FRONT_BODY_AREAS, ...BACK_BODY_AREAS];

// Background silhouette — a single warm outline behind all zone paths
const BODY_SILHOUETTE_PATH =
  // Head
  "M180 8 C218 8 248 40 248 80 C248 118 218 138 200 138 " +
  // Neck to right shoulder
  "Q208 148 208 160 Q274 158 298 184 Q310 198 308 220 " +
  // Right arm
  "Q316 260 318 300 Q320 340 316 360 " +
  // Right hand
  "Q324 386 328 408 Q332 436 324 448 Q306 456 282 446 Q266 432 264 404 Q262 378 264 358 " +
  // Right torso and hip
  "L254 210 Q248 242 250 308 Q246 344 242 356 Q212 364 182 364 " +
  // Left hip
  "Q152 364 118 356 Q114 344 110 308 Q112 242 106 210 " +
  // Left hand
  "L96 358 Q98 378 96 404 Q94 432 78 446 Q54 456 36 448 Q28 436 32 408 Q36 386 44 360 " +
  // Left arm
  "Q40 340 42 300 Q44 260 52 220 " +
  // Left shoulder to neck
  "Q50 198 62 184 Q86 158 152 160 Q152 148 160 138 " +
  // Back to head
  "C142 138 112 118 112 80 C112 40 142 8 180 8 Z " +
  // Torso down to legs (separate sub-path)
  "M120 356 Q124 384 136 408 Q136 440 138 480 Q140 510 142 520 " +
  // Left knee/calf/foot
  "Q134 540 132 562 Q128 600 132 640 Q134 660 128 680 Q122 700 136 708 Q160 712 172 696 Q176 680 170 660 " +
  // Left calf up to inner thigh
  "Q174 630 172 560 Q172 540 170 520 L180 510 " +
  // Cross to right inner thigh
  "L190 520 Q188 540 188 560 Q186 630 190 660 " +
  // Right foot
  "Q184 680 188 696 Q200 712 224 708 Q238 700 232 680 Q226 660 228 640 " +
  // Right calf/knee
  "Q232 600 228 562 Q226 540 218 520 Q220 510 222 480 Q224 440 224 408 Q236 384 240 356 " +
  "Q210 364 180 364 Q150 364 120 356 Z";

const CONDITION_SMART_DEFAULTS: Record<MedicalCondition, Record<string, string>> = {
  "ehlers-danlos": {
    "left-hip": "joint-pain",
    "right-hip": "joint-pain",
    "left-knee": "reduced-range-motion",
    "right-knee": "reduced-range-motion",
    "left-shoulder": "joint-pain",
    "right-shoulder": "joint-pain",
    "left-hand": "joint-pain",
    "right-hand": "joint-pain",
    "left-foot": "joint-pain",
    "right-foot": "joint-pain",
    "neck": "stiffness",
    "abdomen": "pain",
    "upper-back": "pain",
    "lower-back": "pain",
    "left-shoulder-back": "joint-pain",
    "right-shoulder-back": "joint-pain",
  },
  fibromyalgia: {
    "left-hip": "muscle-pain",
    "right-hip": "muscle-pain",
    "left-shoulder": "tenderness",
    "right-shoulder": "tenderness",
    "neck": "stiffness",
    "abdomen": "muscle-pain",
    "left-thigh": "muscle-pain",
    "right-thigh": "muscle-pain",
    "upper-back": "muscle-pain",
    "lower-back": "muscle-pain",
    "left-glute": "muscle-pain",
    "right-glute": "muscle-pain",
    "left-hamstring": "muscle-pain",
    "right-hamstring": "muscle-pain",
  },
  migraine: {
    head: "headache",
    "head-back": "headache",
    neck: "stiffness",
    "neck-back": "stiffness",
  },
  asthma: {
    chest: "chest-tightness",
  },
  sad: {
    neck: "stiffness",
    "upper-back": "muscle-pain",
    "lower-back": "muscle-pain",
  },
  "pollen-allergy": {
    chest: "chest-tightness",
  },
  general: {},
};

function getSmartDefaultSymptom(areaId: string, userConditions: MedicalCondition[]): string {
  for (const condition of userConditions) {
    const defaults = CONDITION_SMART_DEFAULTS[condition];
    if (defaults && defaults[areaId]) {
      return defaults[areaId];
    }
  }
  const area = ALL_BODY_AREAS.find(a => a.id === areaId);
  return area?.defaultSymptom || "pain";
}

function getSeverityColors(severity: SeverityLevel) {
  switch (severity) {
    case "good":
      return { fill: "#cce4f0", stroke: "#2d9abe", text: "#05426a" };
    case "bearable":
      return { fill: "#fff3cd", stroke: "#e6a817", text: "#05426a" };
    case "tricky":
      return { fill: "#f8d7da", stroke: "#c24b4c", text: "#05426a" };
  }
}

function getNextSeverity(current: SeverityLevel): SeverityLevel {
  switch (current) {
    case "good": return "bearable";
    case "bearable": return "tricky";
    case "tricky": return "good";
  }
}

function getSeverityShape(severity: SeverityLevel): typeof Circle {
  switch (severity) {
    case "good": return Circle;
    case "bearable": return Square;
    case "tricky": return Triangle;
  }
}

function getSeverityEmoji(severity: SeverityLevel): string {
  switch (severity) {
    case "good": return "🟢";
    case "bearable": return "🟡";
    case "tricky": return "🔴";
  }
}

/** Compute a simple centroid from an SVG path string (averages all numeric coordinate pairs). */
function getPathCentroid(d: string): { cx: number; cy: number } {
  const nums = d.match(/-?\d+(?:\.\d+)?/g);
  if (!nums || nums.length < 2) return { cx: 180, cy: 350 };
  let sx = 0, sy = 0, n = 0;
  for (let i = 0; i + 1 < nums.length; i += 2) {
    sx += parseFloat(nums[i]);
    sy += parseFloat(nums[i + 1]);
    n++;
  }
  return { cx: Math.round(sx / n), cy: Math.round(sy / n) };
}

const LONG_PRESS_DURATION = 500;

export function BodyMap({ onSelectionsChange, initialSelections = [] }: BodyMapProps) {
  const userConditions = LocalStorageManager.getUserConditions();
  const userConditionIds = userConditions.map(c => c.condition) as MedicalCondition[];

  const [bodyView, setBodyView] = useState<BodyView>("front");

  const [areaStates, setAreaStates] = useState<Record<string, BodyAreaState>>(() => {
    const initial: Record<string, BodyAreaState> = {};
    ALL_BODY_AREAS.forEach(area => {
      const existing = initialSelections.find(sel => sel.areaId === area.id);
      if (existing) {
        initial[area.id] = {
          severity: existing.severity as SeverityLevel,
          symptomIds: existing.symptomIds || [existing.symptomId],
        };
      } else {
        initial[area.id] = {
          severity: "good",
          symptomIds: [getSmartDefaultSymptom(area.id, userConditionIds)],
        };
      }
    });
    return initial;
  });

  const [symptomDialogArea, setSymptomDialogArea] = useState<BodyAreaConfig | null>(null);
  const [dialogSymptoms, setDialogSymptoms] = useState<string[]>([]);
  const [hoveredArea, setHoveredArea] = useState<string | null>(null);

  const longPressTimer = useRef<NodeJS.Timeout | null>(null);
  const longPressTriggered = useRef(false);
  const pressStartTime = useRef<number>(0);
  const hasInitialized = useRef(false);

  useEffect(() => {
    if (!hasInitialized.current) {
      hasInitialized.current = true;
      const selections: BodyMapSelection[] = Object.entries(areaStates).map(([areaId, state]) => {
        const area = ALL_BODY_AREAS.find(a => a.id === areaId)!;
        const primarySymptom = DEFAULT_SYMPTOMS.find(s => s.id === state.symptomIds[0]);
        return {
          areaId,
          areaName: area?.name || areaId,
          severity: state.severity,
          symptomId: state.symptomIds[0],
          symptomName: primarySymptom?.name || state.symptomIds[0],
          symptomIds: state.symptomIds,
        };
      });
      onSelectionsChange(selections);
    }
  }, [areaStates, onSelectionsChange]);

  useEffect(() => {
    if (symptomDialogArea) {
      const currentSymptoms = areaStates[symptomDialogArea.id]?.symptomIds || [];
      setDialogSymptoms(currentSymptoms.length > 0 ? currentSymptoms : [getSmartDefaultSymptom(symptomDialogArea.id, userConditionIds)]);
    }
  }, [symptomDialogArea, areaStates, userConditionIds]);

  // Show ALL body-located symptoms — users may experience any symptom regardless
  // of their diagnosed condition. Condition-matched ones sort first.
  const availableSymptoms = DEFAULT_SYMPTOMS
    .filter(symptom => symptom.needsLocation)
    .sort((a, b) => {
      const aMatches = a.medicalConditions.some(c => userConditionIds.includes(c as MedicalCondition));
      const bMatches = b.medicalConditions.some(c => userConditionIds.includes(c as MedicalCondition));
      if (aMatches && !bMatches) return -1;
      if (!aMatches && bMatches) return 1;
      return 0;
    });

  const notifyChange = useCallback((newStates: Record<string, BodyAreaState>) => {
    const selections: BodyMapSelection[] = Object.entries(newStates).map(([areaId, state]) => {
      const area = ALL_BODY_AREAS.find(a => a.id === areaId)!;
      const primarySymptom = DEFAULT_SYMPTOMS.find(s => s.id === state.symptomIds[0]);
      return {
        areaId,
        areaName: area?.name || areaId,
        severity: state.severity,
        symptomId: state.symptomIds[0],
        symptomName: primarySymptom?.name || state.symptomIds[0],
        symptomIds: state.symptomIds,
      };
    });
    onSelectionsChange(selections);
  }, [onSelectionsChange]);

  const currentBodyAreas = bodyView === "front" ? FRONT_BODY_AREAS : BACK_BODY_AREAS;

  const toggleBodyView = useCallback(() => {
    setBodyView(prev => (prev === "front" ? "back" : "front"));
  }, []);

  const clearLongPress = useCallback(() => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  }, []);

  const handlePointerDown = useCallback(
    (area: BodyAreaConfig) => {
      longPressTriggered.current = false;
      pressStartTime.current = Date.now();

      longPressTimer.current = setTimeout(() => {
        longPressTriggered.current = true;
        clearLongPress();
        setDialogSymptoms(
          areaStates[area.id]?.symptomIds || [getSmartDefaultSymptom(area.id, userConditionIds)]
        );
        setSymptomDialogArea(area);
      }, LONG_PRESS_DURATION);
    },
    [areaStates, userConditionIds, clearLongPress]
  );

  const handlePointerUp = useCallback(
    (area: BodyAreaConfig) => {
      clearLongPress();

      if (longPressTriggered.current) {
        longPressTriggered.current = false;
        return;
      }

      const pressDuration = Date.now() - pressStartTime.current;
      if (pressDuration >= LONG_PRESS_DURATION) {
        return;
      }

      const currentState = areaStates[area.id];
      const nextSeverity = getNextSeverity(currentState.severity);

      const newStates = {
        ...areaStates,
        [area.id]: {
          ...currentState,
          severity: nextSeverity,
        },
      };

      setAreaStates(newStates);
      notifyChange(newStates);
    },
    [areaStates, notifyChange, clearLongPress]
  );

  const handlePointerCancel = useCallback(() => {
    clearLongPress();
    longPressTriggered.current = false;
  }, [clearLongPress]);

  const toggleSymptom = (symptomId: string) => {
    setDialogSymptoms(prev => {
      if (prev.includes(symptomId)) {
        return prev.filter(id => id !== symptomId);
      } else {
        return [...prev, symptomId];
      }
    });
  };

  const handleSymptomSave = useCallback(() => {
    if (!symptomDialogArea) return;

    const finalSymptoms =
      dialogSymptoms.length > 0
        ? dialogSymptoms
        : [getSmartDefaultSymptom(symptomDialogArea.id, userConditionIds)];

    const newStates = {
      ...areaStates,
      [symptomDialogArea.id]: {
        ...areaStates[symptomDialogArea.id],
        symptomIds: finalSymptoms,
      },
    };

    setAreaStates(newStates);
    notifyChange(newStates);
    setSymptomDialogArea(null);
  }, [symptomDialogArea, dialogSymptoms, areaStates, notifyChange, userConditionIds]);

  const cycleSeverity = useCallback(
    (area: BodyAreaConfig) => {
      const currentState = areaStates[area.id];
      const nextSeverity = getNextSeverity(currentState.severity);

      const newStates = {
        ...areaStates,
        [area.id]: {
          ...currentState,
          severity: nextSeverity,
        },
      };

      setAreaStates(newStates);
      notifyChange(newStates);
    },
    [areaStates, notifyChange]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent, area: BodyAreaConfig) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        cycleSeverity(area);
      } else if (e.key === "s" || e.key === "S") {
        e.preventDefault();
        setDialogSymptoms(
          areaStates[area.id]?.symptomIds || [getSmartDefaultSymptom(area.id, userConditionIds)]
        );
        setSymptomDialogArea(area);
      }
    },
    [cycleSeverity, areaStates, userConditionIds]
  );

  const getAreaState = (areaId: string): BodyAreaState => {
    return areaStates[areaId] || { severity: "good", symptomIds: [] };
  };

  const nonGoodCount = Object.values(areaStates).filter(s => s.severity !== "good").length;

  return (
    <div className="relative w-full">
      {/* Screen reader status */}
      <div className="sr-only" role="status" aria-live="polite">
        {nonGoodCount === 0
          ? "All body areas feeling good. Tap an area to change severity, or long press for symptom options."
          : `${nonGoodCount} area${nonGoodCount !== 1 ? "s" : ""} need attention.`}
      </div>

      {/* Instructions */}
      <div className="text-center mb-4 p-3 bg-[#05426a] rounded-xl">
        <p className="text-white font-medium text-sm">
          Tap to cycle: {getSeverityEmoji("good")} Good → {getSeverityEmoji("bearable")} Bearable → {getSeverityEmoji("tricky")} Tricky
        </p>
        <p className="text-[#cce4f0] text-xs mt-1">Long press or press S for symptom options</p>
      </div>

      {/* Front/Back Toggle */}
      <div className="flex justify-center mb-4">
        <button
          onClick={toggleBodyView}
          className="flex items-center gap-2 px-4 py-2 bg-[#2d9abe] hover:bg-[#2d9abe]/80 text-white font-medium rounded-xl transition-colors focus:outline-none focus-visible:ring-4 focus-visible:ring-[#cce4f0]"
          data-testid="toggle-body-view"
          aria-label={`Currently viewing ${bodyView} of body. Click to view ${bodyView === "front" ? "back" : "front"}`}
        >
          <RotateCcw className="w-4 h-4" />
          <span>Viewing: {bodyView === "front" ? "Front" : "Back"}</span>
        </button>
      </div>

      {/* Legend */}
      <div className="flex justify-center gap-4 mb-4 p-2 bg-[#05426a]/50 rounded-lg">
        {(["good", "bearable", "tricky"] as SeverityLevel[]).map(sev => {
          const colors = getSeverityColors(sev);
          const ShapeIcon = getSeverityShape(sev);
          return (
            <div key={sev} className="flex items-center gap-1.5">
              <div
                className="w-6 h-6 rounded flex items-center justify-center"
                style={{ backgroundColor: colors.fill, border: `2px solid ${colors.stroke}` }}
              >
                <ShapeIcon className="w-3.5 h-3.5" style={{ color: colors.stroke }} />
              </div>
              <span className="text-white text-sm font-medium capitalize">{sev}</span>
            </div>
          );
        })}
      </div>

      {/* SVG Body Map */}
      <svg
        viewBox="20 0 320 720"
        className="w-full h-auto min-h-[500px] sm:min-h-[600px]"
        role="application"
        aria-label="Interactive body map for symptom tracking"
        style={{ maxHeight: "75vh" }}
      >
        <defs>
          {/* Colorblind accessibility patterns */}
          <pattern id="stripes-pattern" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="6" stroke="#f7ad7b" strokeWidth="2" />
          </pattern>
          <pattern id="crosshatch-pattern" patternUnits="userSpaceOnUse" width="6" height="6">
            <path d="M0,0 L6,6 M6,0 L0,6" stroke="#eb6061" strokeWidth="1" />
          </pattern>
          {/* Soft inner glow for the silhouette */}
          <filter id="silhouette-glow" x="-10%" y="-10%" width="120%" height="120%">
            <feGaussianBlur in="SourceGraphic" stdDeviation="4" />
          </filter>
        </defs>

        {/* Warm background body silhouette */}
        <path
          d={BODY_SILHOUETTE_PATH}
          fill="#e6f4f9"
          stroke="#b3d9ea"
          strokeWidth="3"
          strokeLinejoin="round"
          opacity="0.55"
          filter="url(#silhouette-glow)"
          pointerEvents="none"
        />
        <path
          d={BODY_SILHOUETTE_PATH}
          fill="none"
          stroke="#2d9abe"
          strokeWidth="2"
          strokeLinejoin="round"
          opacity="0.3"
          pointerEvents="none"
        />

        {/* Render body areas as paths */}
        {currentBodyAreas.map(area => {
          const state = getAreaState(area.id);
          const colors = getSeverityColors(state.severity);
          const isHovered = hoveredArea === area.id;
          const centroid = getPathCentroid(area.path);

          // Determine readable font size based on zone size (small zones get smaller text)
          const isSmallZone = ["neck", "neck-back"].includes(area.id) ||
            area.id.includes("knee") || area.id.includes("foot") || area.id.includes("heel");
          const fontSize = isSmallZone ? 8 : 9;

          return (
            <g key={area.id}>
              {/* Interactive body area path */}
              <path
                d={area.path}
                fill={colors.fill}
                stroke={colors.stroke}
                strokeWidth={isHovered ? "3" : "1.5"}
                strokeLinejoin="round"
                onPointerDown={() => handlePointerDown(area)}
                onPointerUp={() => handlePointerUp(area)}
                onPointerCancel={handlePointerCancel}
                onPointerLeave={() => {
                  handlePointerCancel();
                  setHoveredArea(null);
                }}
                onPointerEnter={() => setHoveredArea(area.id)}
                onKeyDown={e => handleKeyDown(e, area)}
                className="cursor-pointer outline-none transition-all duration-150"
                role="button"
                aria-label={`${area.name}: ${state.severity}. ${state.symptomIds.length} symptom${state.symptomIds.length !== 1 ? "s" : ""}. Tap to cycle, long press for options.`}
                tabIndex={0}
                data-testid={`bodymap-${area.id}`}
                style={{
                  filter: isHovered ? "brightness(0.92) drop-shadow(0 0 4px rgba(45,154,190,0.5))" : "none",
                }}
              />

              {/* Pattern overlay for colorblind accessibility */}
              {state.severity === "bearable" && (
                <path d={area.path} fill="url(#stripes-pattern)" opacity="0.4" pointerEvents="none" />
              )}
              {state.severity === "tricky" && (
                <path d={area.path} fill="url(#crosshatch-pattern)" opacity="0.4" pointerEvents="none" />
              )}

              {/* Zone name overlaid inside the zone */}
              <text
                x={centroid.cx}
                y={centroid.cy}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={fontSize}
                fontWeight="600"
                fill={colors.text}
                opacity={isHovered ? 1 : 0.85}
                pointerEvents="none"
                className="select-none"
              >
                {area.name}
              </text>

              {/* Multi-symptom count badge */}
              {state.symptomIds.length > 1 && (
                <g pointerEvents="none">
                  <circle
                    cx={centroid.cx + 16}
                    cy={centroid.cy - 10}
                    r="7"
                    fill="#2d9abe"
                    stroke="white"
                    strokeWidth="1.2"
                  />
                  <text
                    x={centroid.cx + 16}
                    y={centroid.cy - 10}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize="8"
                    fontWeight="bold"
                    fill="white"
                  >
                    {state.symptomIds.length}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* Focus ring styles */}
        <style>{`
          path:focus-visible {
            outline: 4px solid #2d9abe;
            outline-offset: 2px;
          }
        `}</style>
      </svg>

      {/* Summary of non-good areas */}
      {nonGoodCount > 0 && (
        <div className="mt-4 p-4 bg-[#05426a] rounded-xl" data-testid="body-map-summary">
          <h3 className="text-sm font-semibold mb-2 text-white">
            Areas needing attention ({nonGoodCount})
          </h3>
          <div className="flex flex-wrap gap-2">
            {Object.entries(areaStates)
              .filter(([, state]) => state.severity !== "good")
              .map(([areaId, state]) => {
                const area = ALL_BODY_AREAS.find(a => a.id === areaId);
                if (!area) return null;
                const colors = getSeverityColors(state.severity);
                const ShapeIcon = getSeverityShape(state.severity);
                const symptomNames = state.symptomIds.map(id => {
                  const symptom = DEFAULT_SYMPTOMS.find(s => s.id === id);
                  return symptom?.name || id;
                });
                return (
                  <div
                    key={areaId}
                    className="flex flex-col gap-0.5 px-3 py-2 rounded-lg text-sm font-medium"
                    style={{
                      backgroundColor: colors.fill,
                      border: `2px solid ${colors.stroke}`,
                      color: colors.text,
                    }}
                  >
                    <div className="flex items-center gap-1.5">
                      <ShapeIcon className="w-3 h-3" style={{ color: colors.stroke }} />
                      <span className="font-bold">{area.name}</span>
                    </div>
                    <div className="text-xs opacity-80">
                      {symptomNames.slice(0, 2).join(", ")}
                      {symptomNames.length > 2 && ` +${symptomNames.length - 2}`}
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* Multi-symptom selection dialog */}
      <Dialog open={!!symptomDialogArea} onOpenChange={open => !open && setSymptomDialogArea(null)}>
        <DialogContent className="max-w-md bg-[#1d6a8d] border-[#2d9abe] text-white">
          <DialogHeader>
            <DialogTitle className="text-xl text-white">{symptomDialogArea?.name}</DialogTitle>
            <DialogDescription className="text-[#cce4f0]">
              Select all symptoms that apply (you can choose multiple)
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 mt-2">
            <div className="grid gap-2 max-h-[50vh] overflow-y-auto pr-2">
              {availableSymptoms.map(symptom => {
                const isSelected = dialogSymptoms.includes(symptom.id);
                return (
                  <button
                    key={symptom.id}
                    onClick={() => toggleSymptom(symptom.id)}
                    className={`w-full min-h-[56px] p-4 rounded-xl border-2 text-left transition-all
                      ${
                        isSelected
                          ? "bg-[#41b59e] border-[#41b59e] text-white"
                          : "bg-[#05426a] border-[#2d9abe] text-white hover:bg-[#2d9abe]/30"
                      }
                      focus:outline-none focus-visible:ring-4 focus-visible:ring-[#cce4f0] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1d6a8d]`}
                    data-testid={`symptom-checkbox-${symptom.id}`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-6 h-6 rounded border-2 flex items-center justify-center transition-colors
                        ${isSelected ? "bg-white border-white" : "border-[#cce4f0]"}`}
                      >
                        {isSelected && <Check className="w-4 h-4 text-[#41b59e]" />}
                      </div>
                      <span className="text-base font-medium">{symptom.name}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {dialogSymptoms.length > 0 && (
              <div className="p-3 bg-[#05426a] rounded-lg">
                <p className="text-xs text-[#cce4f0] mb-2">Selected ({dialogSymptoms.length}):</p>
                <div className="flex flex-wrap gap-1">
                  {dialogSymptoms.map(id => {
                    const symptom = DEFAULT_SYMPTOMS.find(s => s.id === id);
                    return (
                      <span
                        key={id}
                        className="px-2 py-1 bg-[#41b59e] text-white text-xs rounded-full font-medium"
                      >
                        {symptom?.name || id}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            <Button
              onClick={handleSymptomSave}
              className="w-full min-h-[56px] text-lg font-bold bg-[#41b59e] hover:bg-[#41b59e]/90 text-white border-0"
              data-testid="save-symptom-button"
            >
              Done ({dialogSymptoms.length} selected)
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export type { BodyMapSelection, SeverityLevel };
