package models

type StatusType struct {
	Base
	Name string

	Statuses []Status `gorm:"foreignKey:StatusTypeID"`
}
