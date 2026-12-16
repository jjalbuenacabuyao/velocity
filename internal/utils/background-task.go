package utils

import (
	"context"
	"log/slog"
	"runtime/debug"
)

// maxBackgroundTasks caps how many detached tasks may run at once.
const maxBackgroundTasks = 64

var backgroundSlots = make(chan struct{}, maxBackgroundTasks)

// Go runs fn detached from the request that spawned it, so a handler can
// respond before secondary work (activities, notifications) finishes. When all
// slots are taken it runs fn inline instead, trading latency for a bounded
// connection count.
func Go(ctx context.Context, task string, fn func(context.Context)) {
	detached := context.WithoutCancel(ctx)

	select {
	case backgroundSlots <- struct{}{}:
		go func() {
			defer func() { <-backgroundSlots }()
			defer recoverBackgroundTask(task)
			fn(detached)
		}()
	default:
		slog.Warn("background task queue full, running inline", "task", task)
		defer recoverBackgroundTask(task)
		fn(detached)
	}
}

// recoverBackgroundTask keeps a panic in detached work from killing the
// process. Gin's Recovery middleware only covers the goroutine it runs on.
func recoverBackgroundTask(task string) {
	if r := recover(); r != nil {
		slog.Error("background task panicked", "task", task, "panic", r, "stack", string(debug.Stack()))
	}
}
