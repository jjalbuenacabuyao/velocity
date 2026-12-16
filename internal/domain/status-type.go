package domain

type StatusType int

const (
	StatusTypeBacklog StatusType = iota
	StatusTypeInProgress
	StatusTypeDone
	StatusTypeCancelled
	StatusTypeDuplicate
)

var AllStatusTypes = []StatusType{
	StatusTypeBacklog,
	StatusTypeInProgress,
	StatusTypeDone,
	StatusTypeCancelled,
	StatusTypeDuplicate,
}

func (st StatusType) String() string {
	switch st {
	case StatusTypeBacklog:
		return "Backlog"
	case StatusTypeInProgress:
		return "In Progress"
	case StatusTypeDone:
		return "Done"
	case StatusTypeCancelled:
		return "Cancelled"
	case StatusTypeDuplicate:
		return "Duplicate"
	default:
		return "Unknown"
	}
}
