import { inject, Service } from '@angular/core';
import { mutationOptions } from '@tanstack/angular-query';
import { ChatRepo } from '@core/api/chat-repo';
import { ChatMessage } from '@_shared/types';

@Service()
export class ChatMutation {
  private chatRepo = inject(ChatRepo);

  send() {
    return mutationOptions({
      mutationFn: ({
        workspaceId,
        messages,
      }: {
        workspaceId: string;
        messages: ChatMessage[];
      }) => this.chatRepo.send(workspaceId, messages),
    });
  }
}
