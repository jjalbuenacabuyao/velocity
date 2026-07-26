import { HttpTestingController } from '@angular/common/http/testing';
import { NotificationRepo } from '@core/api/notification-repo';
import { makeNotification } from '@testing/fixtures';
import { expectCall, injectRepo } from '@testing/http';

describe('NotificationRepo', () => {
  let repo: NotificationRepo;
  let http: HttpTestingController;

  beforeEach(() => ({ repo, http } = injectRepo(NotificationRepo)));
  afterEach(() => http.verify());

  it('returns notifications together with the unread count', async () => {
    const response = {
      notifications: [makeNotification()],
      unreadCount: 1,
    };

    await expect(
      expectCall(
        http,
        repo.getNotifications('w1'),
        { method: 'GET', url: '/api/workspaces/w1/notifications' },
        response,
      ),
    ).resolves.toEqual(response);
  });

  it('marks one notification read with an empty body', async () => {
    await expectCall(http, repo.markNotificationRead('w1', 'n1'), {
      method: 'PATCH',
      url: '/api/workspaces/w1/notifications/n1/read',
      body: {},
    });
  });

  it('marks everything read on the bulk endpoint', async () => {
    await expectCall(http, repo.markAllNotificationsRead('w1'), {
      method: 'PATCH',
      url: '/api/workspaces/w1/notifications/read-all',
      body: {},
    });
  });
});
