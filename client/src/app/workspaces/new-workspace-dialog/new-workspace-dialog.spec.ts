import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NewWorkspaceDialog } from './new-workspace-dialog';

describe('NewWorkspaceDialog', () => {
  let component: NewWorkspaceDialog;
  let fixture: ComponentFixture<NewWorkspaceDialog>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NewWorkspaceDialog],
    }).compileComponents();

    fixture = TestBed.createComponent(NewWorkspaceDialog);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('keeps the form invalid until the workspace name has at least 3 non-whitespace characters', () => {
    expect(component.workspaceForm().invalid()).toBe(true);

    component.workspaceModel.set({ workspaceName: 'ab' });
    expect(component.workspaceForm.workspaceName().invalid()).toBe(true);
    expect(component.workspaceForm().invalid()).toBe(true);

    component.workspaceModel.set({ workspaceName: 'abc' });
    expect(component.workspaceForm.workspaceName().valid()).toBe(true);
    expect(component.workspaceForm().valid()).toBe(true);
  });

  it('reports the custom whitespace validation error', () => {
    component.workspaceModel.set({ workspaceName: '   ' });

    expect(component.workspaceForm.workspaceName().errors()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: 'whitespace',
          message: 'Workspace name cannot be an empty space',
        }),
      ]),
    );
  });
});
