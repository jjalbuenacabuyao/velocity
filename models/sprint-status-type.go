package models

type SprintStatusType int

const (
	SprintStatusTypeDraft SprintStatusType = iota
	SprintStatusTypeActive
	SprintStatusTypeDone
)

var AllSprintStatusTypes = []SprintStatusType{
	SprintStatusTypeDraft,
	SprintStatusTypeActive,
	SprintStatusTypeDone,
}

func (st SprintStatusType) String() string {
	switch st {
	case SprintStatusTypeDraft:
		return "Draft"
	case SprintStatusTypeActive:
		return "Active"
	case SprintStatusTypeDone:
		return "Done"
	default:
		return "Unknown"
	}
}
