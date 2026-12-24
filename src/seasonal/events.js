import Snowfall from "./Snowfall"
import ChristmasCard from "./ChristmasCard"
import { Lights, SantaHat } from "./Decorations"
import { christmas } from "./schedules"

export const events = [{
  ...christmas,
  name: "Giáng sinh",
  effects: [Snowfall],
  decorations: { logo: SantaHat, sidebar: Lights },
  dialog: ChristmasCard,
}]
