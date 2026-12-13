import { useEffect, useMemo, useState } from "react";
import {
  CROP_TASKS,
  CROP_TOTAL_DAYS,
  addDays,
  dayOffsetDays,
  getStageIdForOffset,
  parseDateInput,
  totalWeeks,
  type CropKey,
  type StageId,
} from "../cropCalendar";
import {
  addToSharedMandiSlip,
  getRecommendedTreatmentsForDiagnosis,
  treatmentToMandiLine,
  type MandiListLine,
} from "../agriStore";
import {
  CROP_NAMES,
  getCropName,
  getStageTitle,
  getTaskDescription,
  getTaskTitle,
} from "../cropCalendarTexts";
import { getUiStrings } from "../cropCalendarUiText";

export type CropCalendarFarm = {
  id: number;
  name: string;
  crop?: string;
  plantingDate?: string;
};

type Props = {
  farms: CropCalendarFarm[];
  language?: string;
  onSowingDateChange?: (farmId: number, crop: CropKey, sowingDate: string) => void;
};

const SETTINGS_PREFIX = "ayvam-crop-calendar-settings-v1";
const TASKS_PREFIX = "ayvam-crop-calendar-tasks-v1";

type CalendarSettings = {
  crop?: CropKey;
  sowingDate?: string;
};

function readSettings(farmId: number): CalendarSettings {
  try {
    const raw = localStorage.getItem(`${SETTINGS_PREFIX}:${farmId}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as CalendarSettings;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (error) {
    console.error("Could not read crop calendar settings.", error);
    return {};
  }
}

function saveSettings(farmId: number, settings: CalendarSettings) {
  try {
    localStorage.setItem(
      `${SETTINGS_PREFIX}:${farmId}`,
      JSON.stringify(settings)
    );
  } catch (error) {
    console.error("Could not save crop calendar settings.", error);
  }
}

function readChecked(farmId: number): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(`${TASKS_PREFIX}:${farmId}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, boolean>;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed;
    }
  } catch (error) {
    console.error("Could not read crop calendar task state.", error);
  }
  return {};
}

function saveChecked(farmId: number, state: Record<string, boolean>) {
  try {
    localStorage.setItem(`${TASKS_PREFIX}:${farmId}`, JSON.stringify(state));
  } catch (error) {
    console.error("Could not save crop calendar task state.", error);
  }
}

const CALENDAR_CROP_KEYS: CropKey[] = [
  "rice", "cotton", "chilli", "maize", "groundnut", "tomato",
  "wheat", "sugarcane", "tur", "soybean", "potato", "banana",
];

const CROP_KEY_ALIASES: Record<string, CropKey> = {
  paddy: "rice",
  chili: "chilli",
  chilly: "chilli",
  corn: "maize",
  peanut: "groundnut",
  arhar: "tur",
  tuvar: "tur",
  "red gram": "tur",
  "redgram": "tur",
  moongphali: "groundnut",
  "sugar cane": "sugarcane",
  aloo: "potato",
};

function parseCropKey(value?: string): CropKey {
  const normalized = (value || "").trim().toLowerCase();
  if ((CALENDAR_CROP_KEYS as string[]).includes(normalized)) {
    return normalized as CropKey;
  }
  const alias = CROP_KEY_ALIASES[normalized];
  if (alias) return alias;
  return "rice";
}

function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function parseStoredSowing(value?: string): Date | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const direct = parseDateInput(trimmed);
  if (direct) return direct;
  const full = new Date(trimmed);
  if (isNaN(full.getTime())) return null;
  return new Date(
    Date.UTC(full.getUTCFullYear(), full.getUTCMonth(), full.getUTCDate())
  );
}

type TaskInfo = {
  id: string;
  stageId: StageId;
  offsetDays: number;
  dueDate: Date;
};

type WeekRow = {
  weekNumber: number;
  start: Date;
  end: Date;
  tasks: TaskInfo[];
};

export default function CropCalendar({
  farms,
  language = "en",
  onSowingDateChange,
}: Props) {
  const [farmId, setFarmId] = useState<string>(
    farms.length > 0 ? String(farms[0].id) : ""
  );
  const [crop, setCrop] = useState<CropKey>("rice");
  const [sowingDate, setSowingDate] = useState("");
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [storageError, setStorageError] = useState("");

  const selectedFarm =
    farms.find((farm) => String(farm.id) === farmId) || farms[0];

  useEffect(() => {
    if (!selectedFarm) return;
    const stored = readSettings(selectedFarm.id);
    const initialCrop: CropKey = stored.crop
      ? parseCropKey(stored.crop)
      : parseCropKey(selectedFarm.crop);
    setCrop(initialCrop);
    if (stored.sowingDate) {
      setSowingDate(stored.sowingDate);
    } else {
      const planted = parseStoredSowing(selectedFarm.plantingDate);
      setSowingDate(planted ? formatDate(planted) : "");
    }
    setChecked(readChecked(selectedFarm.id));
    setStorageError("");
  }, [selectedFarm?.id]);

  const parsedSowing = useMemo(() => parseDateInput(sowingDate), [sowingDate]);
  const today = useMemo(
    () => new Date(new Date().toISOString().slice(0, 10) + "T00:00:00Z"),
    []
  );
  const todayOffset = useMemo(() => {
    if (!parsedSowing) return null;
    return dayOffsetDays(parsedSowing, today);
  }, [parsedSowing, today]);

  const currentStageId = useMemo(() => {
    if (todayOffset === null || todayOffset < 0) return null;
    return getStageIdForOffset(crop, todayOffset);
  }, [crop, todayOffset]);

  const tasks: TaskInfo[] = useMemo(() => {
    if (!parsedSowing) return [];
    return (CROP_TASKS[crop] || CROP_TASKS.rice).map((task) => ({
      id: task.id,
      stageId: task.stageId,
      offsetDays: task.offsetDays,
      dueDate: addDays(parsedSowing, task.offsetDays),
    }));
  }, [crop, parsedSowing]);

  const weeks: WeekRow[] = useMemo(() => {
    if (!parsedSowing) return [];
    const totalDays = CROP_TOTAL_DAYS[crop];
    const weekCount = totalWeeks(crop);
    const rows: WeekRow[] = [];
    for (let index = 0; index < weekCount; index += 1) {
      const startOffset = index * 7;
      const endOffset = Math.min(startOffset + 6, totalDays - 1);
      rows.push({
        weekNumber: index + 1,
        start: addDays(parsedSowing, startOffset),
        end: addDays(parsedSowing, endOffset),
        tasks: tasks.filter(
          (task) =>
            task.offsetDays >= startOffset && task.offsetDays <= endOffset
        ),
      });
    }
    return rows;
  }, [crop, parsedSowing, tasks]);

  const strings = getUiStrings(language);
  const cropOptions = CALENDAR_CROP_KEYS.map((key) => ({
    key,
    label: getCropName(language, key) || CROP_NAMES.en[key],
  }));

  const stageBadgeForOffset = (offset: number): StageId | null =>
    getStageIdForOffset(crop, offset);

  const isTaskChecked = (task: TaskInfo): boolean => checked[task.id] === true;

  const toggleTask = (taskId: string) => {
    if (!selectedFarm) return;
    setChecked((current) => {
      const next = { ...current };
      if (next[taskId]) {
        delete next[taskId];
      } else {
        next[taskId] = true;
      }
      try {
        saveChecked(selectedFarm.id, next);
        setStorageError("");
      } catch (saveError) {
        console.error("Could not persist crop calendar tasks.", saveError);
        setStorageError("Could not save task changes on this device.");
      }
      return next;
    });
  };

  const commitSettings = (nextCrop: CropKey, nextSowingDate: string) => {
    if (!selectedFarm) return;
    try {
      saveSettings(selectedFarm.id, {
        crop: nextCrop,
        sowingDate: nextSowingDate,
      });
      setStorageError("");
    } catch (saveError) {
      console.error("Could not persist crop calendar settings.", saveError);
      setStorageError("Could not save crop/sowing date on this device.");
    }
    onSowingDateChange?.(selectedFarm.id, nextCrop, nextSowingDate);
  };

  const handleCropChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const nextCrop = event.target.value as CropKey;
    setCrop(nextCrop);
    commitSettings(nextCrop, sowingDate);
  };

  const handleSowingDateChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const nextDate = event.target.value;
    setSowingDate(nextDate);
    commitSettings(crop, nextDate);
  };

  const [slipMessage, setSlipMessage] = useState("");

  const addWeekToDosageSlip = (weekTasks: TaskInfo[]) => {
    const cropName = getCropName(language, crop) || CROP_NAMES.en[crop];
    const lines: MandiListLine[] = [];
    for (const task of weekTasks) {
      const title = getTaskTitle(language, task.id);
      const desc = getTaskDescription(language, task.id);
      const diagnosis = `${title} — ${desc}`.trim();
      // Fertilizer / nutrition tasks -> nutrient recommendations.
      const matched = getRecommendedTreatmentsForDiagnosis(
        `${diagnosis} urea dap`,
        cropName,
      ).detailed.filter((t) => t.kind === "nutrient" || t.kind === "organic");
      for (const treatment of matched) {
        const line = treatmentToMandiLine(treatment, diagnosis, cropName, 1);
        lines.push({ ...line, source: "calendar" });
      }
    }
    if (!lines.length) {
      setSlipMessage("No fertilizer inputs were found for this week.");
      return;
    }
    for (const line of lines) addToSharedMandiSlip(line);
    setSlipMessage(
      `${lines.length} item(s) added to your Mandi Dosage Slip (Agri Store → Mandi Dosage Slip).`,
    );
    window.setTimeout(() => setSlipMessage(""), 4000);
  };

  if (!selectedFarm) {
    return (
      <section className="mx-auto max-w-6xl space-y-5 pb-10">
        <header className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-6 dark:border-emerald-900 dark:from-emerald-950/50 dark:to-slate-950">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-300">
            AYVAM AI · Crop Calendar
          </p>
          <h1 className="mt-2 text-2xl font-bold">{strings.title}</h1>
        </header>
        <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm dark:border-slate-800 dark:bg-slate-900">
          {strings.emptyFarm}
        </p>
      </section>
    );
  }

  const harvestEnd = parsedSowing
    ? addDays(parsedSowing, CROP_TOTAL_DAYS[crop] - 1)
    : null;

  return (
    <section className="mx-auto max-w-6xl space-y-5 pb-10">
      <header className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 to-white p-6 dark:border-emerald-900 dark:from-emerald-950/50 dark:to-slate-950">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-300">
          AYVAM AI · Crop Calendar
        </p>
        <h1 className="mt-2 text-2xl font-bold">{strings.title}</h1>
        <p className="mt-2 max-w-3xl text-sm opacity-80">{strings.subtitle}</p>
      </header>

      {storageError && (
        <p
          role="alert"
          className="rounded-xl bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-100"
        >
          {storageError}
        </p>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block text-sm font-semibold">
            {strings.farmLabel}
            <select
              value={String(selectedFarm.id)}
              onChange={(event) => setFarmId(event.target.value)}
              className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              {farms.map((farm) => (
                <option key={farm.id} value={String(farm.id)}>
                  {farm.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-semibold">
            {strings.cropLabel}
            <select
              value={crop}
              onChange={handleCropChange}
              className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              {cropOptions.map((option) => (
                <option key={option.key} value={option.key}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-semibold">
            {strings.sowingDateLabel}
            <input
              type="date"
              value={sowingDate}
              onChange={handleSowingDateChange}
              className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </label>
        </div>
        <p className="mt-3 text-xs opacity-70">{strings.saveHint}</p>
        {parsedSowing && harvestEnd && (
          <p className="mt-2 text-sm font-semibold">
            Sowing {formatDate(parsedSowing)} · {strings.harvestWindowLabel}{" "}
            {formatDate(harvestEnd)}
          </p>
        )}
      </div>


      {!parsedSowing && (
        <p className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100">
          {strings.setSowingHint}
        </p>
      )}

      {parsedSowing && currentStageId && (
        <p className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-sm dark:border-emerald-800 dark:bg-emerald-950/40">
          🌿{" "}
          <strong>
            {strings.currentStageLabel}:{" "}
            {getStageTitle(language, currentStageId)}
          </strong>
        </p>
      )}

      {parsedSowing && (
        <div className="space-y-4">
          {weeks.map((week) => {
            const weekStartOffset = dayOffsetDays(parsedSowing, week.start);
            const weekStage =
              stageBadgeForOffset(weekStartOffset) || "landPrep";
            const isCurrentWeek =
              todayOffset !== null &&
              weekStartOffset <= todayOffset &&
              todayOffset <= dayOffsetDays(parsedSowing, week.end);
            const isPastWeek = todayOffset !== null && dayOffsetDays(parsedSowing, week.end) < todayOffset;
            const weekDoneCount = week.tasks.filter(isTaskChecked).length;
            return (
              <article
                key={week.weekNumber}
                className={`rounded-2xl border bg-white p-5 shadow-sm dark:bg-slate-900 ${
                  isCurrentWeek
                    ? "border-emerald-500 ring-2 ring-emerald-200 dark:border-emerald-700 dark:ring-emerald-950"
                    : "border-slate-200 dark:border-slate-800"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold">
                      {strings.weekLabel(week.weekNumber)} ·{" "}
                      {getStageTitle(language, weekStage)}
                    </h2>
                    <p className="mt-1 text-xs opacity-70">
                      {formatDate(week.start)} – {formatDate(week.end)}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold ${
                      isCurrentWeek
                        ? "bg-emerald-700 text-white"
                        : isPastWeek
                          ? "bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-100"
                          : "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-100"
                    }`}
                  >
                    {isCurrentWeek
                      ? strings.currentStageLabel
                      : isPastWeek
                        ? `${strings.completedLabel} (${weekDoneCount}/${week.tasks.length})`
                        : strings.upcomingLabel}
                  </span>
                </div>
                <ul className="mt-3 space-y-2">
                  {week.tasks.length > 0 && (
                    <li className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => addWeekToDosageSlip(week.tasks)}
                        className="rounded-xl bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-600"
                      >
                        🧾 Add week inputs to Mandi Dosage Slip
                      </button>
                      {slipMessage && (
                        <span role="status" className="text-xs font-semibold text-emerald-800 dark:text-emerald-200">
                          {slipMessage}
                        </span>
                      )}
                    </li>
                  )}
                  {week.tasks.length === 0 && (
                    <li className="text-sm opacity-70">{strings.noTasks}</li>
                  )}
                  {week.tasks.map((task) => {
                    const done = isTaskChecked(task);
                    const overdue =
                      !done &&
                      todayOffset !== null &&
                      task.offsetDays < todayOffset;
                    return (
                      <li key={task.id} className="flex items-start gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={done}
                          onChange={() => toggleTask(task.id)}
                          aria-label={`${getTaskTitle(language, task.id)} — ${
                            done ? strings.markNotDoneLabel : strings.markDoneLabel
                          }`}
                          className="mt-1 accent-emerald-600"
                        />
                        <span>
                          <span className={done ? "line-through opacity-70" : ""}>
                            {getTaskTitle(language, task.id)}
                          </span>
                          {overdue && (
                            <span className="ml-2 rounded-full bg-red-100 px-2 py-0.5 text-xs font-bold text-red-800 dark:bg-red-950 dark:text-red-200">
                              {strings.overdueLabel}
                            </span>
                          )}
                          <span className="block text-xs opacity-70">
                            {strings.dueLabel}: {formatDate(task.dueDate)} ·{" "}
                            {getTaskDescription(language, task.id)}
                          </span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}

