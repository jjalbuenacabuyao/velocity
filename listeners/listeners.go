package listeners

import laravel "go.laravel.com"

var All = []laravel.Listener{
	laravel.Listen(PublishIssueCreated),
	laravel.Listen(PublishIssueChanged),
	laravel.Listen(PublishIssueDeleted),
	laravel.Listen(PublishIssueFeedChanged),
	laravel.Listen(PublishNotifications),
	laravel.Listen(PublishSprintChanged),
	laravel.Listen(PublishSprintFeedChanged),
	laravel.Listen(PublishSprintDeleted),
	laravel.ListenQueued(QueueAutomations),
	laravel.ListenQueued(QueueSprintAutomations),
}
