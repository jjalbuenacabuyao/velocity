export type Tag = {
  id: number;
  title: string;
  color: string;
  projectId: number;
};

export type CreateTagRequest = Omit<Tag, 'id'>;
