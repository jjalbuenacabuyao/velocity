import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { QueryClient } from '@tanstack/angular-query-experimental';
import { WorkspaceStore } from '@core/store';
import { Mutations } from '../_data/mutations';

import { DeleteConfirmationDialog } from './delete-confirmation-dialog';

describe('DeleteConfirmationDialog', () => {
  let component: DeleteConfirmationDialog;
  let fixture: ComponentFixture<DeleteConfirmationDialog>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DeleteConfirmationDialog],
      providers: [
        {
          provide: MAT_DIALOG_DATA,
          useValue: { kind: 'status', itemId: 1, workspaceId: 1 },
        },
        {
          provide: MatDialogRef,
          useValue: { close: jasmine.createSpy('close') },
        },
        {
          provide: Mutations,
          useValue: {
            deleteStatusMutation: () => ({ mutationFn: async () => undefined }),
            deletePriorityLevelMutation: () => ({ mutationFn: async () => undefined }),
          },
        },
        {
          provide: WorkspaceStore,
          useValue: {
            workspace: jasmine.createSpy('workspace').and.returnValue(null),
            updateWorkspaceDefaults: jasmine.createSpy('updateWorkspaceDefaults'),
          },
        },
        {
          provide: QueryClient,
          useValue: {},
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DeleteConfirmationDialog);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
