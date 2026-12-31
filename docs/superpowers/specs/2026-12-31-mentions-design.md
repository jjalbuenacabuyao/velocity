# Mentions in issues and sprints

Status: approved on 2026-12-31. Items marked **(my call)** were settled here
rather than discussed.

## Why

Someone writing an issue or a sprint update should be able to call a colleague's
attention to it by typing `@` and their name.

## Goals

- `@` works in the comments, replies and descriptions of issues and sprints, and
  in the new issue and new sub-issue forms.
- It lists only the people who can see that issue or sprint, and filters as you
  type.
- The person mentioned is told: "DEV-12: Jane Doe mentioned you".

## Not included

- Docs pages, project and team descriptions, scrumsheets, automation comments.
- The new and edit sprint forms, which are plain text boxes.
- Email. Notifications stay in the app.
- A page of everything that mentions you.

This has failed if a mention tells someone about an issue or sprint they can't
see, or if editing a text tells people again.

## Approaches

1. **Save the person's ID inside the mention, in the text itself. Chosen.** The
   server reads the IDs out of the text it saves and compares them with those in
   the text it replaces.
2. **Match typed names.** Breaks when two people share a name, or one changes it.
3. **A table of mentions.** Only worth it for a page of everything that mentions
   you.

## How it behaves

- A mention shows as a highlighted name. It keeps the name it was written with.
  **(my call)**
- Backspace right after a mention removes all of it. **(my call)**
- A follower who is mentioned gets the mention, not also "commented on this" or
  "updated description".
- Editing tells only the people the text didn't mention before.
- Being mentioned makes you follow the issue or sprint. You can unfollow.
- Mentioning yourself tells nobody. **(my call)**
- Nobody else can see a draft sprint, so the mentions in its description and
  comments are sent when it leaves draft.
- The server checks again who may see the issue or sprint, whatever the browser
  sends. An ID that doesn't pass is ignored. **(my call)**
