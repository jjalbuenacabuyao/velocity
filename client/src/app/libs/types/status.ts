import { Base } from "./base";

export type Status = Base & {
  name: string;
  order: string;
  workspaceId: string;
  statusTypeId: string;
}