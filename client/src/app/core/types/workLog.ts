export type WorkLog = {
  id: number;
  title: string;
  startDate: string;
  endDate: string;
  description: string;
  userId: number;
};

export type UpdateWorklogRequest = Partial<Omit<WorkLog, 'id' | 'userId'>>;