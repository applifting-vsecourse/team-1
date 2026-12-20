import { describe, expect, it } from "vitest"

import { copyDayOverview, previewCopy } from "@/features/program/lib/copy"

const block = (date: string, startTime: string, endTime: string, name: string) => ({
  date,
  startTime,
  endTime,
  name,
})

describe("previewCopy", () => {
  const source = {
    startsOn: "2027-07-19",
    endsOn: "2027-07-21",
    blocks: [
      block("2027-07-19", "10:00", "11:00", "A"),
      block("2027-07-21", "10:00", "11:00", "C"),
    ],
  }
  const target = { startsOn: "2027-07-12", endsOn: "2027-07-13" }

  it("maps day N to day N and counts the blocks of days the target lacks", () => {
    const plan = previewCopy(source, target, [])
    expect(plan.copies.map((item) => [item.name, item.date])).toEqual([["A", "2027-07-12"]])
    expect(plan.skipped).toBe(1)
    expect(plan.skippedDays).toEqual([3])
  })

  it("reports an overlap with a kept block, not a touching one", () => {
    const plan = previewCopy(source, target, [
      block("2027-07-12", "10:30", "12:00", "Hry"),
      block("2027-07-12", "11:00", "12:00", "Touch"),
    ])
    expect(plan.overlaps).toEqual([{ date: "2027-07-12", first: "A", second: "Hry" }])
  })
})

describe("copyDayOverview", () => {
  it("counts blocks by source day and associates overlaps with the matching target day", () => {
    const source = {
      startsOn: "2027-07-19",
      endsOn: "2027-07-21",
      blocks: [
        block("2027-07-21", "09:00", "10:00", "Last"),
        block("2027-07-19", "10:00", "11:00", "A"),
        block("2027-07-19", "11:00", "12:00", "B"),
        block("2027-07-18", "09:00", "10:00", "Outside"),
      ],
    }
    const target = { startsOn: "2027-08-01", endsOn: "2027-08-02" }
    const plan = previewCopy(source, target, [block("2027-08-01", "10:15", "10:45", "Kept")])
    expect(copyDayOverview(source, target, plan)).toEqual([
      {
        sourceDate: "2027-07-18",
        targetDate: undefined,
        day: undefined,
        count: 1,
        isSkipped: true,
        overlaps: [],
      },
      {
        sourceDate: "2027-07-19",
        targetDate: "2027-08-01",
        day: 1,
        count: 2,
        isSkipped: false,
        overlaps: [{ date: "2027-08-01", first: "A", second: "Kept" }],
      },
      {
        sourceDate: "2027-07-20",
        targetDate: "2027-08-02",
        day: 2,
        count: 0,
        isSkipped: false,
        overlaps: [],
      },
      {
        sourceDate: "2027-07-21",
        targetDate: undefined,
        day: 3,
        count: 1,
        isSkipped: true,
        overlaps: [],
      },
    ])
  })

  it("does not mark a day without blocks as skipped, even when the target lacks it", () => {
    const source = {
      startsOn: "2027-07-19",
      endsOn: "2027-07-20",
      blocks: [
        block("2027-07-19", "10:00", "11:00", "A"),
        block("2027-07-25", "10:00", "11:00", "Late"),
      ],
    }
    const target = { startsOn: "2027-08-01", endsOn: "2027-08-01" }
    const days = copyDayOverview(source, target, previewCopy(source, target, []))
    expect(days.map(({ sourceDate, isSkipped }) => [sourceDate, isSkipped])).toEqual([
      ["2027-07-19", false],
      ["2027-07-20", false],
      ["2027-07-25", true],
    ])
  })
})
