// Package gemini calls Google's Interactions API.
package gemini

import (
	"context"
	"encoding/json/jsontext"
	"encoding/json/v2"
	"errors"
	"net/http"
	"strings"
	"time"

	"go.laravel.com/httpclient"
)

var (
	ErrNotConfigured = errors.New("gemini: GEMINI_API_KEY is not set")
	ErrRateLimited   = errors.New("gemini: rate limited")
	ErrBusy          = errors.New("gemini: the model is overloaded")
)

type Client struct {
	key, model, url string
}

func New(key, model, baseURL string) *Client {
	return &Client{key: key, model: model, url: strings.TrimSuffix(baseURL, "/") + "/v1beta/interactions"}
}

func (c *Client) Configured() bool {
	return c.key != ""
}

type Tool struct {
	Type        string         `json:"type"`
	Name        string         `json:"name"`
	Description string         `json:"description"`
	Parameters  map[string]any `json:"parameters"`
}

type Text struct {
	Type string `json:"type"`
	Text string `json:"text"`
}

type Step struct {
	Type      string         `json:"type"`
	ID        string         `json:"id,omitzero"`
	Name      string         `json:"name,omitzero"`
	CallID    string         `json:"call_id,omitzero"`
	Arguments map[string]any `json:"arguments,omitzero"`
	Content   []Text         `json:"content,omitzero"`
	Result    []Text         `json:"result,omitzero"`
	IsError   bool           `json:"is_error,omitzero"`
}

func Message(kind, text string) Step {
	return Step{Type: kind, Content: []Text{{Type: "text", Text: text}}}
}

type request struct {
	Model             string           `json:"model"`
	SystemInstruction string           `json:"system_instruction"`
	Input             []jsontext.Value `json:"input"`
	Tools             []Tool           `json:"tools"`
	Store             bool             `json:"store"`
}

// Generate returns the steps the model added. They're kept as raw JSON too,
// because its thought steps have to be sent back exactly as they arrived.
func (c *Client) Generate(ctx context.Context, system string, input []jsontext.Value, tools []Tool) ([]Step, []jsontext.Value, error) {
	if !c.Configured() {
		return nil, nil, ErrNotConfigured
	}

	res, err := httpclient.Header("x-goog-api-key", c.key).
		Timeout(60*time.Second).
		// An overloaded model often answers a moment later.
		Retry(3, time.Second, 2*time.Second).
		RetryWhen(func(err error, _ int) bool { return status(err) == http.StatusServiceUnavailable }).
		JSON(request{Model: c.model, SystemInstruction: system, Input: input, Tools: tools}).
		Post(ctx, c.url)
	if err == nil {
		err = res.EnsureSuccessful()
	}
	if failed, ok := errors.AsType[*httpclient.ConnectionError](err); ok && failed.Timeout() {
		return nil, nil, ErrBusy
	}
	switch status(err) {
	case http.StatusTooManyRequests:
		return nil, nil, ErrRateLimited
	case http.StatusServiceUnavailable:
		return nil, nil, ErrBusy
	}
	if err != nil {
		return nil, nil, err
	}

	body, err := res.JSON[struct {
		Steps []jsontext.Value `json:"steps"`
	}]()
	if err != nil {
		return nil, nil, err
	}

	steps := make([]Step, len(body.Steps))
	for i, raw := range body.Steps {
		if err := json.Unmarshal(raw, &steps[i]); err != nil {
			return nil, nil, err
		}
	}

	return steps, body.Steps, nil
}

func status(err error) int {
	if failed, ok := errors.AsType[*httpclient.StatusError](err); ok {
		return failed.Response.Status
	}

	return 0
}
