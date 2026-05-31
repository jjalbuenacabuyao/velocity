package models

type StatusType struct {
	Base
	Name string `json:"name"`

	Statuses []Status `gorm:"foreignKey:StatusTypeID" json:"statuses,omitempty"`
}
