package commands

import laravel "go.laravel.com"

var All = []laravel.Command{
	&PruneAttachments{},
	&EmptyTrash{},
	&EnableAssistant{},
	&DisableAssistant{},
}
