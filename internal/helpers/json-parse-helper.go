package helpers

import (
	"encoding/json"
	"errors"
	"strings"

	"github.com/google/uuid"
)

func IsJSONNull(raw json.RawMessage) bool {
	return strings.EqualFold(strings.TrimSpace(string(raw)), "null")
}

func ParseRequiredStringJSON(raw json.RawMessage) (string, error) {
	if IsJSONNull(raw) {
		return "", errors.New("field cannot be null")
	}

	var value string
	if err := json.Unmarshal(raw, &value); err != nil {
		return "", err
	}

	return value, nil
}

func ParseOptionalStringJSON(raw json.RawMessage) (*string, error) {
	if IsJSONNull(raw) {
		return nil, nil
	}

	value, err := ParseRequiredStringJSON(raw)
	if err != nil {
		return nil, err
	}

	return &value, nil
}

func ParseRequiredUUIDJSON(raw json.RawMessage) (uuid.UUID, error) {
	value, err := ParseRequiredStringJSON(raw)
	if err != nil {
		return uuid.Nil, err
	}

	id, err := uuid.Parse(value)
	if err != nil {
		return uuid.Nil, err
	}

	return id, nil
}

func ParseOptionalUUIDJSON(raw json.RawMessage) (*uuid.UUID, error) {
	if IsJSONNull(raw) {
		return nil, nil
	}

	id, err := ParseRequiredUUIDJSON(raw)
	if err != nil {
		return nil, err
	}

	return &id, nil
}

func ParseOptionalIntJSON(raw json.RawMessage) (*int, error) {
	if IsJSONNull(raw) {
		return nil, nil
	}

	var value int
	if err := json.Unmarshal(raw, &value); err != nil {
		return nil, err
	}

	return &value, nil
}

func ParseRequiredIntJSON(raw json.RawMessage) (int, error) {
	if IsJSONNull(raw) {
		return 0, errors.New("field cannot be null")
	}

	var value int
	if err := json.Unmarshal(raw, &value); err != nil {
		return 0, err
	}

	return value, nil
}

func ParseDonePercentageJSON(raw json.RawMessage) (int, error) {
	value, err := ParseRequiredIntJSON(raw)
	if err != nil {
		return 0, err
	}
	if value < 0 || value > 100 {
		return 0, errors.New("done percentage must be between 0 and 100")
	}

	return value, nil
}

func ParseOptionalDateJSON(raw json.RawMessage) (any, error) {
	if IsJSONNull(raw) {
		return nil, nil
	}

	value, err := ParseRequiredStringJSON(raw)
	if err != nil {
		return nil, err
	}

	return ParseOptionalDate(&value)
}

func ParseUUIDSliceJSON(raw json.RawMessage) ([]uuid.UUID, error) {
	if IsJSONNull(raw) {
		return []uuid.UUID{}, nil
	}

	var values []string
	if err := json.Unmarshal(raw, &values); err != nil {
		return []uuid.UUID{}, err
	}

	ids := make([]uuid.UUID, 0, len(values))
	for _, value := range values {
		id, err := uuid.Parse(value)
		if err != nil {
			return []uuid.UUID{}, err
		}
		ids = append(ids, id)
	}

	return ids, nil
}
