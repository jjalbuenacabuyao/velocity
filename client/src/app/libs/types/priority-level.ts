import { Base } from "./base";

export type PriorityLevel = Base & {
  name: string;
  order: string;
  workspaceId: string;
  icon: string;
}