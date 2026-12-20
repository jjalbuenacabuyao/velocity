package commands

import (
	"context"
	"fmt"
	"strings"

	laravel "go.laravel.com"
	"go.laravel.com/console"
	"go.laravel.com/feature"
	"go.laravel.com/model"

	"app/features"
	"app/models"
)

type EnableAssistant struct{}

func (*EnableAssistant) Name() string { return "assistant:enable" }

func (*EnableAssistant) Description() string { return "Turn the assistant on for a person" }

func (*EnableAssistant) Arguments() []laravel.Argument { return emailArgument }

func (*EnableAssistant) Run(ctx context.Context, c *console.Console) error {
	user, err := userByEmail(ctx, c.Args[0])
	if err != nil {
		return err
	}
	if err := feature.For(&user).Activate(ctx, features.Assistant); err != nil {
		return err
	}

	c.Successf("The assistant is on for %s.", user.Email)

	return nil
}

type DisableAssistant struct{}

func (*DisableAssistant) Name() string { return "assistant:disable" }

func (*DisableAssistant) Description() string { return "Turn the assistant off for a person" }

func (*DisableAssistant) Arguments() []laravel.Argument { return emailArgument }

func (*DisableAssistant) Run(ctx context.Context, c *console.Console) error {
	user, err := userByEmail(ctx, c.Args[0])
	if err != nil {
		return err
	}
	if err := feature.For(&user).Deactivate(ctx, features.Assistant); err != nil {
		return err
	}

	c.Successf("The assistant is off for %s.", user.Email)

	return nil
}

var emailArgument = []laravel.Argument{
	{Name: "EMAIL", Description: "The person's sign-in email", Required: true},
}

func userByEmail(ctx context.Context, email string) (models.User, error) {
	email = strings.ToLower(strings.TrimSpace(email))

	users, err := model.Query[models.User]().WhereEq("email", email).Get(ctx)
	if err != nil {
		return models.User{}, err
	}
	if len(users) == 0 {
		return models.User{}, fmt.Errorf("no account has the email %s", email)
	}

	return users[0], nil
}
