import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DeleteViewAlertDialog } from './delete-view-alert-dialog';

describe('DeleteViewAlertDialog', () => {
  let component: DeleteViewAlertDialog;
  let fixture: ComponentFixture<DeleteViewAlertDialog>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DeleteViewAlertDialog],
    }).compileComponents();

    fixture = TestBed.createComponent(DeleteViewAlertDialog);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('view', {
      id: 'view-1',
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      createdById: 'user-1',
      name: 'My view',
      type: 'issues',
      isPrivate: false,
      payload: '{}',
      teamId: 'team-1',
      workspaceId: 'workspace-1',
    });
    fixture.componentRef.setInput('viewType', 'issues');
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
