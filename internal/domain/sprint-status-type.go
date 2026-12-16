package domain

type SprintStatusType int

// The ordinals are persisted, and both the client and the sprint-status
// settings page rely on them ascending in lifecycle order. Planning was
// inserted after Draft, which shifted Active and Done up by one — see the
// sprint-status-type-insert-planning migration in internal/database/migration.go.
const (
	SprintStatusTypeDraft SprintStatusType = iota
	SprintStatusTypePlanning
	SprintStatusTypeActive
	SprintStatusTypeDone
)

var AllSprintStatusTypes = []SprintStatusType{
	SprintStatusTypeDraft,
	SprintStatusTypePlanning,
	SprintStatusTypeActive,
	SprintStatusTypeDone,
}

func (st SprintStatusType) String() string {
	switch st {
	case SprintStatusTypeDraft:
		return "Draft"
	case SprintStatusTypePlanning:
		return "Planning"
	case SprintStatusTypeActive:
		return "Active"
	case SprintStatusTypeDone:
		return "Done"
	default:
		return "Unknown"
	}
}
