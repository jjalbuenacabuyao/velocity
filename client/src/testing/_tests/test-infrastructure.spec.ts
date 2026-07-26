import { TestBed } from '@angular/core/testing';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { supabase } from '@core/auth';
import { UserAvatar } from '@_shared/ui-widgets/user-avatar/user-avatar';
import { StatusRepo } from '@core/api/status-repo';
import { HttpTestingController } from '@angular/common/http/testing';
import { makeTestQueryClient, runMutation } from '../query';
import { stubNoSession } from '../supabase';
import { makeStatus } from '../fixtures';

describe('test infrastructure', () => {
  it('S1: supabase.auth can be spied on and reports no session', async () => {
    stubNoSession();

    const { data } = await supabase.auth.getSession();

    expect(data.session).toBeNull();
  });

  it('S3: MutationObserver drives onMutate/onError/onSettled with a client', async () => {
    const client = makeTestQueryClient();
    const seen: string[] = [];
    client.setQueryData(['thing'], 'before');

    await runMutation(
      client,
      {
        mutationFn: () => Promise.reject(new Error('boom')),
        onMutate: (_vars: unknown, context: any) => {
          seen.push('onMutate');
          expect(context.client).toBe(client);
          const previous = context.client.getQueryData(['thing']);
          context.client.setQueryData(['thing'], 'optimistic');

          return { previous };
        },
        onError: (
          _err: unknown,
          _vars: unknown,
          onMutateResult: any,
          context: any,
        ) => {
          seen.push('onError');
          context.client.setQueryData(['thing'], onMutateResult.previous);
        },
        onSettled: (
          _data: unknown,
          _err: unknown,
          _vars: unknown,
          _res: unknown,
          context: any,
        ) => {
          seen.push('onSettled');
          expect(context.client).toBe(client);
        },
      },
      { name: 'x' },
    );

    expect(seen).toEqual(['onMutate', 'onError', 'onSettled']);
    expect(client.getQueryData(['thing'])).toBe('before');
  });

  it('S4: renders a leaf component with signal inputs, zoneless', async () => {
    const fixture = TestBed.createComponent(UserAvatar);
    fixture.componentRef.setInput('user', {
      firstName: 'Ada',
      lastName: 'Lovelace',
    });
    await fixture.whenStable();

    expect(fixture.nativeElement.textContent).toContain('AL');
  });

  it('global providers supply a fresh QueryClient per test', () => {
    const client = TestBed.inject(QueryClient);

    expect(client.getQueryData(['leaked'])).toBeUndefined();
    client.setQueryData(['leaked'], 'value');
    expect(client.getQueryData(['leaked'])).toBe('value');
  });

  it('global providers supply the HTTP testing backend', async () => {
    const repo = TestBed.inject(StatusRepo);
    const http = TestBed.inject(HttpTestingController);
    const status = makeStatus();

    const pending = repo.getWorkspaceStatuses('w1');
    const req = http.expectOne('/api/workspaces/w1/statuses');
    expect(req.request.method).toBe('GET');
    req.flush([status]);

    await expect(pending).resolves.toEqual([status]);
    http.verify();
  });
});
