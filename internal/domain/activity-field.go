package domain

type ActivityField int

const (
	ActivityFieldTitle ActivityField = iota
	ActivityFieldDescription
	ActivityFieldStatus
	ActivityFieldAssignee
	ActivityFieldPriorityLevel
	ActivityFieldStartDate
	ActivityFieldDueDate
	ActivityFieldProject
	ActivityFieldSprint
	ActivityFieldTeam
	ActivityFieldTags
	ActivityFieldCreated
	ActivityFieldDependency
)

var AllActivityFields = []ActivityField{
	ActivityFieldTitle,
	ActivityFieldDescription,
	ActivityFieldStatus,
	ActivityFieldAssignee,
	ActivityFieldPriorityLevel,
	ActivityFieldStartDate,
	ActivityFieldDueDate,
	ActivityFieldProject,
	ActivityFieldSprint,
	ActivityFieldTeam,
	ActivityFieldTags,
	ActivityFieldCreated,
	ActivityFieldDependency,
}

func (af ActivityField) String() string {
	switch af {
	case ActivityFieldTitle:
		return "Title"
	case ActivityFieldDescription:
		return "Description"
	case ActivityFieldStatus:
		return "Status"
	case ActivityFieldAssignee:
		return "Assignee"
	case ActivityFieldPriorityLevel:
		return "Priority Level"
	case ActivityFieldStartDate:
		return "Start Date"
	case ActivityFieldDueDate:
		return "Due Date"
	case ActivityFieldProject:
		return "Project"
	case ActivityFieldSprint:
		return "Sprint"
	case ActivityFieldTeam:
		return "Team"
	case ActivityFieldTags:
		return "Tags"
	case ActivityFieldCreated:
		return "Created"
	case ActivityFieldDependency:
		return "Dependency"
	default:
		return "Unknown"
	}
}
