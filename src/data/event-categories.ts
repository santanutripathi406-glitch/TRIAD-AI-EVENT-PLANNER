import type { EventType } from "@/types";
export const TYPE_NAME: Record<EventType, string> = { fest: "College fest", workshop: "Workshop", birthday: "Birthday", conference: "Conference", wedding: "Wedding", seminar: "Seminar", other: "Event" };
const workshop = { Venue: 20, "Food & refreshments": 20, Decoration: 5, "Equipment & tech": 25, "Marketing & invites": 10, Logistics: 5, "Staff & volunteers": 5 };
export const WEIGHTS: Record<EventType, Record<string, number>> = {
  fest: { Venue: 18, "Food & refreshments": 22, Decoration: 10, "Equipment & tech": 20, "Marketing & invites": 8, Logistics: 7, "Staff & volunteers": 5 },
  workshop,
  birthday: { Venue: 25, "Food & refreshments": 35, Decoration: 15, "Equipment & tech": 10, "Marketing & invites": 3, Logistics: 7, "Staff & volunteers": 5 },
  conference: { Venue: 25, "Food & refreshments": 20, Decoration: 5, "Equipment & tech": 22, "Marketing & invites": 10, Logistics: 8, "Staff & volunteers": 10 },
  wedding: { Venue: 25, "Food & refreshments": 35, Decoration: 15, "Equipment & tech": 8, "Marketing & invites": 4, Logistics: 8, "Staff & volunteers": 5 },
  seminar: { Venue: 22, "Food & refreshments": 18, Decoration: 5, "Equipment & tech": 27, "Marketing & invites": 10, Logistics: 8, "Staff & volunteers": 10 },
  other: workshop,
};
export const MAIN: Record<EventType, [string, string]> = {
  fest: ["Cultural & technical events", "Competitions & stage shows"], workshop: ["Hands-on session 1", "Hands-on session 2"],
  birthday: ["Games & activities", "Cake cutting & celebration"], conference: ["Keynote & talks", "Panels & networking"],
  wedding: ["Ceremony", "Reception & dinner"], seminar: ["Talks", "Q&A and discussion"], other: ["Main programme part 1", "Main programme part 2"],
};
