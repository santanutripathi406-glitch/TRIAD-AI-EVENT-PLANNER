export type EventType = "fest" | "workshop" | "birthday" | "conference" | "wedding" | "seminar" | "other";
export type Priority = "High" | "Medium" | "Low";
export interface EventInput { type: EventType; date: string; budget: number; guests: number; loc: string; dur: number; startMin: number; outdoor: boolean }
export interface Task { id: string; name: string; desc: string; pr: Priority; d: number; dep: string[]; role: string; ph: string; when: string }
export interface Feedback { addTasks?: boolean; contingency?: boolean }
export interface Seg { id: string; taskId: string; name: string; start: number; end: number; dep: string[]; pr: Priority; desc: string }
export interface BudgetLine { cat: string; amt: number; pct: number }
export interface CheckItem { id: string; ph: string; text: string; pr: Priority }
export interface WorkOutput { budget: BudgetLine[]; schedule: Seg[]; check: CheckItem[]; allocated: number; unallocated: number; perGuest: number; limitations: string[] }
export interface Finding { sev: Priority; title: string; why: string; fix: string; to: "Mastermind" | "Workhorse" | "User"; key: string; round?: number }
export interface LogEntry { t: string; a: string; act: string; res: string; issue: string; rev: string }
export interface Plan { inp: EventInput; tasks: Task[]; out: WorkOutput; final: Finding[]; fixed: Finding[]; status: string; rounds: number; log: LogEntry[]; audits: { round: number; findings: Finding[] }[]; window: { start: number; end: number }; mode: "Local Planning Mode" }
