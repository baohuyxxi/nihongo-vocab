import Snowfall from "./Snowfall"
import ChristmasCard from "./ChristmasCard"
import { Lights } from "./Decorations"
import { christmas } from "./schedules"

export const events = [{
  ...christmas,
  name: "Giáng sinh",
  effects: [Snowfall],
  decorations: { logo: "/images/minna-christmas.png", sidebar: Lights },
  dialog: ChristmasCard,
}]
