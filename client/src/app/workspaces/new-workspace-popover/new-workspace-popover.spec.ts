import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NewWorkspacePopover } from './new-workspace-popover';

describe('NewWorkspacePopover', () => {
  let component: NewWorkspacePopover;
  let fixture: ComponentFixture<NewWorkspacePopover>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NewWorkspacePopover],
    }).compileComponents();

    fixture = TestBed.createComponent(NewWorkspacePopover);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('keeps the form invalid until the workspace name has at least 3 non-whitespace characters', () => {
    expect(component.workspaceForm().invalid()).toBe(true);

    component.workspaceModel.set({
      workspaceName: 'ab',
      description: 'A description',
    });
    expect(component.workspaceForm.workspaceName().invalid()).toBe(true);
    expect(component.workspaceForm().invalid()).toBe(true);

    component.workspaceModel.set({
      workspaceName: 'abc',
      description: 'A description',
    });
    expect(component.workspaceForm.workspaceName().valid()).toBe(true);
    expect(component.workspaceForm().valid()).toBe(true);
  });

  it('reports the custom whitespace validation error', () => {
    component.workspaceModel.set({
      workspaceName: '   ',
      description: 'A description',
    });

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
