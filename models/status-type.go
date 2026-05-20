package models

type StatusType struct {
	Base,
	Name string

	Statuses []Status `gorm:"foreignKey:StatusID"`
	Issues   []Issue  `gorm:"foreignKey:StatusID"`
}
