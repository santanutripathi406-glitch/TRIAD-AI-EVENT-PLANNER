import type { EventInput, EventType } from "@/types";
const TYPES: EventType[] = ["fest", "workshop", "birthday", "conference", "wedding", "seminar", "other"];
export function validateInput(i: Partial<EventInput>, today = new Date().toISOString().slice(0, 10)): string {
  if (!i.type || !TYPES.includes(i.type)) return "Choose a valid event type.";
  if (!i.date || isNaN(Date.parse(i.date))) return "Choose an event date.";
  if (i.date < today) return "Event date cannot be in the past.";
  if (!(typeof i.budget === "number" && Number.isInteger(i.budget) && i.budget >= 1000)) return "Budget must be a whole number of at least ₹1,000.";
  if (!(typeof i.guests === "number" && Number.isInteger(i.guests) && i.guests >= 1)) return "Guests must be a whole number ≥ 1.";
  if (!(typeof i.dur === "number" && i.dur >= 2 && i.dur <= 14)) return "Duration must be 2–14 hours.";
  if (!(typeof i.startMin === "number" && i.startMin >= 120)) return "Start time must be after 02:00 (setup needs 2 hours).";
  if (i.startMin + i.dur * 60 > 1440) return "Event must end by midnight.";
  return "";
}
