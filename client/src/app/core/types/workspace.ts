import { User } from "./user";

export type Workspace = {
  id: number;
  name: string;
  description: string;
  members: User[];
}

export type MinimalWorkspace = Omit<Workspace, 'members'>;