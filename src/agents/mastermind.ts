import type { EventInput, Feedback, Task } from "@/types";
/** Agent 1: decomposes the event into prioritised, dependency-linked tasks. Sees only event inputs + feedback. */
export function mastermind(inp: EventInput, fb: Feedback): Task[] {
  const t: Task[] = [];
  const A = (id: string, name: string, desc: string, pr: Task["pr"], d: number, dep: string[], role: string, ph: string, when: string) => t.push({ id, name, desc, pr, d, dep, role, ph, when });
  A("T1", "Fix budget & venue shortlist", `Confirm total budget and shortlist venues for ${inp.guests} guests`, "High", 2, [], "Lead organiser", "Planning", "T-30 days");
  A("T2", "Book venue", "Reserve venue; confirm capacity and power", "High", 3, ["T1"], "Lead organiser", "Planning", "T-28 days");
  A("T3", "Book catering & equipment", "Request quotes and confirm food, AV/tech vendors", "High", 5, ["T2"], "Logistics lead", "Booking", "T-21 days");
  A("T4", "Send invitations / publicity", "Invite guests and track RSVPs", "Medium", 3, ["T2"], "Marketing lead", "Booking", "T-18 days");
  A("T5", "Recruit staff & volunteers", "Assign roles and brief the team", "Medium", 2, ["T2"], "Volunteer lead", "Booking", "T-10 days");
  A("T6", "Final headcount & run-of-show", "Lock guest count and agenda; share with team", "High", 1, ["T3", "T4"], "Lead organiser", "Preparation", "T-5 days");
  A("T7", "Setup & vendor arrival", "Decor, AV tests, signage, registration desk", "High", 2, ["T6"], "Logistics lead", "Event day", "Event day");
  A("T8", "Run event", "Execute the programme per schedule", "High", inp.dur, ["T7"], "Lead organiser", "Event day", "Event day");
  A("T9", "Cleanup & vendor settlement", "Strip venue, pay vendors, return equipment", "Medium", 1, ["T8"], "Logistics lead", "Post-event", "Event day");
  if (fb.addTasks) {
    A("T10", "Permissions & safety clearances", "Venue/authority permissions as applicable; first-aid kit", "High", 3, ["T2"], "Lead organiser", "Planning", "T-21 days");
    A("T11", "Contingency & backup plan", "Backup power, indoor fallback, vendor no-show plan", "High", 2, ["T3"], "Lead organiser", "Preparation", "T-7 days");
    t.find((x) => x.id === "T6")!.dep.push("T10", "T11");
  }
  return t;
}
