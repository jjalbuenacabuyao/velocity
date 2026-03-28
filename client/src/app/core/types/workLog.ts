export type WorkLog = {
  id: number;
  title: string;
  startDate: string;
  endDate: string;
  description: string;
  isAllDay: boolean;
  userId: number;
};

export type UpdateWorklogRequest = Partial<Omit<WorkLog, 'id' | 'userId'>>;