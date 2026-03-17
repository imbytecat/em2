export function dateFromWeek(
  year: number,
  week: number,
  dayOfWeek: number,
): Date {
  const jan4 = new Date(year, 0, 4)
  const dow = jan4.getDay() || 7
  const mondayW1 = new Date(year, 0, 4 - dow + 1)
  return new Date(
    mondayW1.getFullYear(),
    mondayW1.getMonth(),
    mondayW1.getDate() + (week - 1) * 7 + (dayOfWeek - 1),
  )
}

export function getISOYearWeek(date: Date = new Date()): {
  year: number
  week: number
} {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const day = d.getDay() || 7
  const thursday = new Date(
    d.getFullYear(),
    d.getMonth(),
    d.getDate() + 4 - day,
  )
  const jan4 = new Date(thursday.getFullYear(), 0, 4)
  const jan4Day = jan4.getDay() || 7
  const mondayW1 = new Date(thursday.getFullYear(), 0, 4 - jan4Day + 1)
  const currentWeekMonday = new Date(
    d.getFullYear(),
    d.getMonth(),
    d.getDate() - day + 1,
  )
  const week =
    1 +
    Math.round(
      (currentWeekMonday.getTime() - mondayW1.getTime()) / 86400000 / 7,
    )
  return { year: thursday.getFullYear(), week }
}

export function getISOWeeksInYear(year: number): number {
  return getISOYearWeek(new Date(year, 11, 28)).week
}

export function assertValidISOWeek(year: number, week: number): void {
  const maxWeek = getISOWeeksInYear(year)
  if (week < 1 || week > maxWeek) {
    throw new Error(`无效周次: ${year} 年最多 ${maxWeek} 周，收到第 ${week} 周`)
  }
}

export interface WeekReportDayRow {
  id: string
  enabled: boolean
  creationId: string
  creationName: string
  modificationId: string
  modificationName: string
  orderNo: number
  formCode: string
  parentId: string | null
  index: number
  depth: number
  expanded: boolean
  expandable: boolean
  checked: boolean | null
  leaf: boolean
  cls: string
  iconCls: string
  icon: string
  glyph: string
  root: boolean
  isLast: boolean
  isFirst: boolean
  allowDrop: boolean
  allowDrag: boolean
  loaded: boolean
  loading: boolean
  href: string
  hrefTarget: string
  qtip: string
  qtitle: string
  qshowDelay: number
  children: null
  visible: boolean
  text: string
  type: 'this' | 'next'
  dayOfWeek: number
  datedate: string
  date: string
  schedule: string
  execution?: string
}

export interface WeekReportInput {
  year?: number
  week?: number
  thisWeekSchedules?: Record<string, string>
  thisWeekExecutions?: Record<string, string>
  nextWeekSchedules?: Record<string, string>
  inheritLastWeekPlan?: boolean
  weekSummary?: string
  projectProgress?: string
}

function createCrudModelId(type: 'this' | 'next', dayOfWeek: number): string {
  const base = type === 'this' ? 8 : 15
  return `Airsoft.common.model.CrudModel-${base + dayOfWeek - 1}`
}

export function normalizeSchedules(
  schedules: Record<string, string> | undefined,
): Record<string, string> {
  if (!schedules) return {}
  const normalized: Record<string, string> = {}
  for (let day = 1; day <= 7; day++) {
    const raw = schedules[day] ?? schedules[String(day)]
    if (raw === undefined) continue
    normalized[String(day)] = raw.trim()
  }
  return normalized
}

export function pickSchedulesFromRows(
  rows: Array<Record<string, unknown>>,
): Record<string, string> {
  return pickRowTextsFromRows(rows, 'schedule')
}

export function pickExecutionsFromRows(
  rows: Array<Record<string, unknown>>,
): Record<string, string> {
  return pickRowTextsFromRows(rows, 'execution')
}

function pickRowTextsFromRows(
  rows: Array<Record<string, unknown>>,
  field: 'schedule' | 'execution',
): Record<string, string> {
  const schedules: Record<string, string> = {}

  for (const row of rows) {
    const rawDay = row.dayOfWeek
    const dayOfWeek =
      typeof rawDay === 'number'
        ? rawDay
        : typeof rawDay === 'string'
          ? Number(rawDay)
          : NaN

    if (!Number.isInteger(dayOfWeek) || dayOfWeek < 1 || dayOfWeek > 7) {
      continue
    }

    const schedule = row[field]
    if (typeof schedule === 'string') {
      schedules[String(dayOfWeek)] = schedule
    }
  }

  return schedules
}

export function buildDayRows(
  year: number,
  week: number,
  type: 'this' | 'next',
  schedules: Record<string, string>,
  executions?: Record<string, string>,
): WeekReportDayRow[] {
  const dayNames = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
  const actualWeek = type === 'next' ? week + 1 : week

  const rows: WeekReportDayRow[] = []
  for (let dayOfWeek = 1; dayOfWeek <= 7; dayOfWeek++) {
    const schedule = schedules[String(dayOfWeek)] ?? ''
    const d = dateFromWeek(year, actualWeek, dayOfWeek)
    const dateLabel = `${dayNames[dayOfWeek - 1]}/${d.getMonth() + 1}.${d.getDate()}`
    rows.push({
      id: createCrudModelId(type, dayOfWeek),
      enabled: false,
      creationId: '',
      creationName: '',
      modificationId: '',
      modificationName: '',
      orderNo: 0,
      formCode: '',
      parentId: null,
      index: -1,
      depth: 0,
      expanded: false,
      expandable: true,
      checked: null,
      leaf: false,
      cls: '',
      iconCls: '',
      icon: '',
      glyph: '',
      root: false,
      isLast: false,
      isFirst: false,
      allowDrop: true,
      allowDrag: true,
      loaded: false,
      loading: false,
      href: '',
      hrefTarget: '',
      qtip: '',
      qtitle: '',
      qshowDelay: 0,
      children: null,
      visible: true,
      text: '',
      type,
      dayOfWeek,
      datedate: d.toISOString(),
      date: dateLabel,
      schedule,
      ...(type === 'this'
        ? { execution: executions?.[String(dayOfWeek)] ?? '' }
        : {}),
    })
  }

  return rows
}
