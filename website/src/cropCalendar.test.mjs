import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addDays,
  buildCropTasks,
  CROP_TASKS,
  CROP_TOTAL_DAYS,
  dayOffsetDays,
  getStageIdForOffset,
  parseDateInput,
  totalWeeks,
} from "./cropCalendar.ts";

function formatDate(date) {
  return date.toISOString().slice(0, 10);
}

const riceSowing = parseDateInput("2024-06-01");
const cottonSowing = parseDateInput("2024-05-15");
const chilliSowing = parseDateInput("2024-07-01");

test("parseDateInput accepts valid ISO dates and rejects invalid ones", () => {
  const valid = parseDateInput("2024-06-01");
  assert.ok(valid);
  assert.equal(formatDate(valid), "2024-06-01");
  assert.equal(parseDateInput(""), null);
  assert.equal(parseDateInput("not-a-date"), null);
  assert.equal(parseDateInput("2024-13-01"), null);
});

test("addDays shifts calendar dates correctly", () => {
  const march1 = new Date(Date.UTC(2024, 2, 1));
  const april1 = addDays(march1, 31);
  assert.equal(formatDate(april1), "2024-04-01");
  const leap = addDays(new Date(Date.UTC(2024, 1, 28)), 2);
  assert.equal(formatDate(leap), "2024-03-01");
});

test("dayOffsetDays measures whole days between dates", () => {
  assert.equal(dayOffsetDays(new Date(Date.UTC(2024, 0, 1)), new Date(Date.UTC(2024, 0, 1))), 0);
  assert.equal(dayOffsetDays(new Date(Date.UTC(2024, 0, 1)), new Date(Date.UTC(2024, 0, 2))), 1);
  assert.equal(dayOffsetDays(new Date(Date.UTC(2024, 0, 5)), new Date(Date.UTC(2024, 0, 1))), -4);
});

test("crop total days are recorded per crop", () => {
  assert.deepEqual(CROP_TOTAL_DAYS, {
    rice: 210,
    cotton: 280,
    chilli: 140,
    maize: 120,
    groundnut: 110,
    tomato: 140,
    wheat: 120,
    sugarcane: 365,
    tur: 160,
    soybean: 100,
    potato: 90,
    banana: 330,
  });
});

test("totalWeeks computes ceiling weeks to harvest", () => {
  assert.equal(totalWeeks("rice"), Math.ceil(210 / 7));
  assert.equal(totalWeeks("cotton"), Math.ceil(280 / 7));
  assert.equal(totalWeeks("chilli"), Math.ceil(140 / 7));
  assert.equal(totalWeeks("potato"), Math.ceil(90 / 7));
  assert.equal(totalWeeks("sugarcane"), Math.ceil(365 / 7));
  assert.equal(totalWeeks("banana"), Math.ceil(330 / 7));
});

test("all 12 crops generate clamped calendar tasks", () => {
  const crops = Object.keys(CROP_TOTAL_DAYS);
  assert.equal(crops.length, 12);
  for (const crop of crops) {
    const tasks = CROP_TASKS[crop];
    assert.equal(tasks.length, 14, crop);
    assert.deepEqual(buildCropTasks(crop), tasks);
    for (const task of tasks) {
      assert.ok(task.id.length > 0, `${crop}/${task.id}`);
      assert.ok(task.offsetDays >= 0 && task.offsetDays <= CROP_TOTAL_DAYS[crop], `${crop}/${task.id} offset`);
      assert.equal(getStageIdForOffset(crop, task.offsetDays) !== null, true, `${crop}/${task.id} stage`);
    }
    assert.equal(tasks.at(-1).offsetDays, CROP_TOTAL_DAYS[crop], `${crop} final harvest`);
  }
});

test("legacy rice, cotton and chilli task offsets remain unchanged", () => {
  for (const crop of ["rice", "cotton", "chilli"]) {
    assert.deepEqual(
      CROP_TASKS[crop].map((task) => [task.id, task.stageId, task.offsetDays]),
      [
        ["landPrep-1", "landPrep", 1],
        ["landPrep-2", "landPrep", 3],
        ["landPrep-3", "landPrep", 5],
        ["germ-1", "germination", 8],
        ["germ-2", "germination", 18],
        ["germ-3", "germination", 30],
        ["weed-1", "weeding", 40],
        ["weed-2", "weeding", 56],
        ["weed-3", "weeding", 72],
        ["top-1", "topDressing", 95],
        ["flower-1", "flowering", 105],
        ["flower-2", "flowering", 115],
        ["harvest-1", "harvest", crop === "rice" ? 206 : crop === "cotton" ? 276 : 136],
        ["harvest-2", "harvest", CROP_TOTAL_DAYS[crop]],
      ],
    );
  }
});

test("stage detection covers land prep, germination, weeding, top dressing, flowering and harvest", () => {
  const riceOffsets = [
    [0, "landPrep"],
    [3, "landPrep"],
    [6, "landPrep"],
    [7, "germination"],
    [20, "germination"],
    [34, "germination"],
    [35, "weeding"],
    [60, "weeding"],
    [90, "weeding"],
    [91, "topDressing"],
    [95, "topDressing"],
    [98, "topDressing"],
    [99, "flowering"],
    [150, "flowering"],
    [196, "flowering"],
    [197, "harvest"],
    [200, "harvest"],
    [210, "harvest"],
  ];
  for (const [offset, expected] of riceOffsets) {
    assert.equal(getStageIdForOffset("rice", offset), expected);
  }
});

test("cotton and chilli stage windows scale with total days", () => {
  assert.equal(getStageIdForOffset("cotton", 276), "harvest");
  assert.equal(getStageIdForOffset("cotton", 99), "flowering");
  assert.equal(getStageIdForOffset("chilli", 136), "harvest");
  assert.equal(getStageIdForOffset("chilli", 126), "flowering");
});

test("stage detection returns null before sowing", () => {
  assert.equal(getStageIdForOffset("rice", -1), null);
  assert.equal(getStageIdForOffset("cotton", -10), null);
});

test("current stage follows today's date relative to sowing", () => {
  const thirtyDaysLater = addDays(riceSowing, 30);
  const offset = dayOffsetDays(riceSowing, thirtyDaysLater);
  assert.equal(offset, 30);
  assert.equal(getStageIdForOffset("rice", offset), "germination");

  const hundredDaysLater = addDays(cottonSowing, 100);
  const offset2 = dayOffsetDays(cottonSowing, hundredDaysLater);
  assert.equal(offset2, 100);
  assert.equal(getStageIdForOffset("cotton", offset2), "flowering");

  const lastDay = addDays(chilliSowing, 140);
  const offset3 = dayOffsetDays(chilliSowing, lastDay);
  assert.equal(offset3, 140);
  assert.equal(getStageIdForOffset("chilli", offset3), "harvest");
});