import {
  AirplaneTiltIcon,
  BasketIcon,
  CarIcon,
  ConfettiIcon,
  ForkKnifeIcon,
  HouseIcon,
  LightningIcon,
  ReceiptIcon,
  ShoppingBagIcon,
} from "@phosphor-icons/react";

/** The keys are stored with each expense, so renaming one needs a migration. */
export const CATEGORIES = {
  bills: { color: "#f5d565", icon: LightningIcon, label: "Bills" },
  food: { color: "#a9bbf5", icon: ForkKnifeIcon, label: "Eating out" },
  fun: { color: "#9fdcd0", icon: ConfettiIcon, label: "Fun" },
  general: { color: "#d3d8cf", icon: ReceiptIcon, label: "General" },
  groceries: { color: "#f5aaa3", icon: BasketIcon, label: "Groceries" },
  home: { color: "#c9b8e8", icon: HouseIcon, label: "Home" },
  shopping: { color: "#f0b6da", icon: ShoppingBagIcon, label: "Shopping" },
  transport: { color: "#ffc091", icon: CarIcon, label: "Transport" },
  travel: { color: "#a6dcf0", icon: AirplaneTiltIcon, label: "Travel" },
};

export type Category = keyof typeof CATEGORIES;
