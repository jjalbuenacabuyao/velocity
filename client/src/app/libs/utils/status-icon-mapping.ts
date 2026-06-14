import { lucideBan, lucideCircleCheck, lucideCircleDashed, lucideContrast } from "@ng-icons/lucide";

export const statusIconMapping: Record<string, string> = {
  'backlog': lucideCircleDashed,
  'inProgress': lucideContrast,
  'done': lucideCircleCheck,
  'cancelled': lucideBan,
}