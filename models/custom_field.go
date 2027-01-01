package models

import (
	"context"
	"fmt"
	"math"
	"net/http"
	"strconv"
	"strings"
	"time"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/web"
)

type CustomFieldType string

const (
	FieldText     CustomFieldType = "text"
	FieldNumber   CustomFieldType = "number"
	FieldDate     CustomFieldType = "date"
	FieldSelect   CustomFieldType = "select"
	FieldCheckbox CustomFieldType = "checkbox"
)

// MaxCustomFields is how many a workspace may have: each is a row on every issue.
const MaxCustomFields = 50

const maxFieldText = 1000

// CustomField is something the workspace keeps about its issues that Velocity
// doesn't have a field for.
type CustomField struct {
	ID          uuid.UUID       `json:"id"`
	WorkspaceID uuid.UUID       `json:"workspaceId"`
	Name        string          `json:"name"`
	Type        CustomFieldType `json:"type"`
	Order       string          `json:"order" db:"sort_order"`
	CreatedAt   time.Time       `json:"createdAt"`
	UpdatedAt   time.Time       `json:"updatedAt"`

	Options []CustomFieldOption `json:"options" model:"has_many"`
}

// CustomFieldOption is one of the values a select may have.
type CustomFieldOption struct {
	ID            uuid.UUID `json:"id"`
	CustomFieldID uuid.UUID `json:"customFieldId"`
	Name          string    `json:"name"`
	Color         string    `json:"color"`
	Position      int       `json:"-"`
	CreatedAt     time.Time `json:"createdAt"`
	UpdatedAt     time.Time `json:"updatedAt"`
}

// FieldsWithOptions lists the workspace's custom fields, each with its options.
func (w *Workspace) FieldsWithOptions(ctx context.Context) ([]CustomField, error) {
	fields, err := model.Related[CustomField](w, "custom_fields").
		OrderByRaw(`sort_order collate "C"`).
		OrderBy("id").
		Get(ctx)
	if err != nil {
		return nil, err
	}

	ids := make([]uuid.UUID, len(fields))
	for i, field := range fields {
		ids[i] = field.ID
	}
	options, err := model.Query[CustomFieldOption]().
		WhereIn("custom_field_id", ids).
		OrderBy("position").
		OrderBy("id").
		Get(ctx)
	if err != nil {
		return nil, err
	}
	for i := range fields {
		fields[i].Options = []CustomFieldOption{}
		for _, option := range options {
			if option.CustomFieldID == fields[i].ID {
				fields[i].Options = append(fields[i].Options, option)
			}
		}
	}

	return fields, nil
}

func customFieldValues(ctx context.Context, issueIDs []uuid.UUID) (map[uuid.UUID]map[uuid.UUID]string, error) {
	type row struct {
		IssueID       uuid.UUID
		CustomFieldID uuid.UUID
		Value         string
	}
	rows, err := db.Table("custom_field_values").
		WhereIn("issue_id", issueIDs).
		Select("issue_id", "custom_field_id").
		SelectRaw("coalesce(option_id::text, value) as value").
		Get[row](ctx)
	if err != nil {
		return nil, err
	}

	values := map[uuid.UUID]map[uuid.UUID]string{}
	for _, row := range rows {
		if values[row.IssueID] == nil {
			values[row.IssueID] = map[uuid.UUID]string{}
		}
		values[row.IssueID][row.CustomFieldID] = row.Value
	}

	return values, nil
}

// SetCustomFields saves the values sent, and says what that changed. A null or
// an empty value clears the field. Call it inside the change's transaction, with
// the workspace locked.
func (i *Issue) SetCustomFields(ctx context.Context, workspace *Workspace, sent map[string]*string) ([]Change, error) {
	if len(sent) == 0 {
		return nil, nil
	}

	fields, err := workspace.FieldsWithOptions(ctx)
	if err != nil {
		return nil, err
	}
	current, err := customFieldValues(ctx, []uuid.UUID{i.ID})
	if err != nil {
		return nil, err
	}

	var changes []Change
	known := 0
	for _, field := range fields {
		raw, ok := sent[field.ID.String()]
		if !ok {
			continue
		}
		known++

		value, message, err := field.read(raw)
		if err != nil {
			return nil, err
		}
		before, had := current[i.ID][field.ID]
		if value == before && had == (value != "") {
			continue
		}
		if err := i.saveCustomField(ctx, field, value); err != nil {
			return nil, err
		}
		changes = append(changes, Change{Field: ActivityCustomField, Message: message})
	}
	if known != len(sent) {
		return nil, web.Errorf(http.StatusBadRequest, "Invalid custom field")
	}

	return changes, nil
}

func (i *Issue) saveCustomField(ctx context.Context, field CustomField, value string) error {
	if value == "" {
		_, err := db.Table("custom_field_values").
			WhereEq("issue_id", i.ID).
			WhereEq("custom_field_id", field.ID).
			Delete(ctx)

		return err
	}

	row := db.Values{"issue_id": i.ID, "custom_field_id": field.ID, "option_id": nil, "value": value}
	if field.Type == FieldSelect {
		row["option_id"], row["value"] = value, nil
	}
	_, err := db.Table("custom_field_values").
		Upsert(ctx, []db.Values{row}, []string{"issue_id", "custom_field_id"}, []string{"option_id", "value"})

	return err
}

// read checks a value sent for the field. It returns how it is kept, which is
// empty for none, and what the issue's history says of it.
func (f CustomField) read(raw *string) (string, string, error) {
	text := ""
	if raw != nil {
		text = strings.TrimSpace(*raw)
	}
	if text == "" || f.Type == FieldCheckbox && text == "false" {
		if f.Type == FieldCheckbox {
			return "", "unticked " + f.Name, nil
		}

		return "", "cleared " + f.Name, nil
	}

	switch f.Type {
	case FieldText:
		if len([]rune(text)) > maxFieldText {
			return "", "", web.Errorf(http.StatusBadRequest, "%s must not be longer than %d characters", f.Name, maxFieldText)
		}

		return text, fmt.Sprintf("set %s to %q", f.Name, shortened(text)), nil
	case FieldNumber:
		number, err := strconv.ParseFloat(text, 64)
		if err != nil || math.Abs(number) > 1e15 || math.IsNaN(number) {
			return "", "", web.Errorf(http.StatusBadRequest, "%s must be a number", f.Name)
		}
		text = strconv.FormatFloat(number, 'f', -1, 64)

		return text, fmt.Sprintf("set %s to %s", f.Name, text), nil
	case FieldDate:
		date, err := time.Parse(time.DateOnly, text)
		if err != nil {
			return "", "", web.Errorf(http.StatusBadRequest, "%s must be a date", f.Name)
		}

		return text, fmt.Sprintf("set %s to %s", f.Name, date.Format("Jan 2, 2006")), nil
	case FieldCheckbox:
		if text == "true" {
			return text, "ticked " + f.Name, nil
		}
	case FieldSelect:
		for _, option := range f.Options {
			if option.ID.String() == text {
				return text, fmt.Sprintf("set %s to %s", f.Name, option.Name), nil
			}
		}
	}

	return "", "", web.Errorf(http.StatusBadRequest, "Invalid %s", f.Name)
}

// shortened keeps a long text from filling the history.
func shortened(text string) string {
	runes := []rune(text)
	if len(runes) <= 80 {
		return text
	}

	return string(runes[:80]) + "…"
}
