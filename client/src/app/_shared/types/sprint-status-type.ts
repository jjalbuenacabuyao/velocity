// Mirrors models.SprintStatusType on the server. The values are persisted and
// sorted on, so they ascend in lifecycle order — keep both sides in step.
export enum SprintStatusType {
  Draft = 0,
  Planning = 1,
  Active = 2,
  Done = 3,
}
