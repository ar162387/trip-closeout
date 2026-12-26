import { TIME_ZONE } from "./trips";

export const formatTime = (value: string | Date) =>
  new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: TIME_ZONE })
    .format(new Date(value))
    .replace(/\u202f/g, " ");

export const FUEL_LEVELS = ["Empty", "1/8", "1/4", "3/8", "1/2", "5/8", "3/4", "7/8", "Full"];
