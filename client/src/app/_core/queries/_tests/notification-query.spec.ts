import { TestBed } from '@angular/core/testing';
import { NotificationRepo } from '@core/api/notification-repo';
import { NotificationQuery } from '@core/queries/notification-query';
import { makeNotification } from '@testing/fixtures';
import { callQueryFn } from '@testing/query';

describe('NotificationQuery', () => {
  const repo = { getNotifications: vi.fn() };
  let query: NotificationQuery;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: NotificationRepo, useValue: repo }],
    });
    query = TestBed.inject(NotificationQuery);
  });

  it('keys the notification list by workspace', () => {
    expect(query.keys.list('w1')).toEqual(['notifications', 'w1']);
    expect(query.keys.list('w1')).not.toEqual(query.keys.list('w2'));
  });

  it('sets no stale time, since realtime pushes drive the badge', () => {
    const options = query.getNotifications('w1');

    expect(options.queryKey).toEqual(query.keys.list('w1'));
    expect(options.staleTime).toBeUndefined();
  });

  it('delegates to the repo', async () => {
    const response = { notifications: [makeNotification()], unreadCount: 1 };
    repo.getNotifications.mockResolvedValue(response);

    await expect(callQueryFn(query.getNotifications('w1'))).resolves.toBe(
      response,
    );
    expect(repo.getNotifications).toHaveBeenCalledWith('w1');
  });
});
