import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { lastValueFrom } from 'rxjs';
import { ChatMessage } from '@_shared/types';

@Service()
export class ChatRepo {
  private http = inject(HttpClient);

  send(workspaceId: string, messages: ChatMessage[]) {
    return lastValueFrom(
      this.http.post<ChatMessage>(`/api/workspaces/${workspaceId}/chat`, {
        messages,
      }),
    );
  }
}
