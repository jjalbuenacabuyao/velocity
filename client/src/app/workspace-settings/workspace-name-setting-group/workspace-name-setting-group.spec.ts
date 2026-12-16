import { ComponentFixture, TestBed } from '@angular/core/testing';

import { WorkspaceNameSettingGroup } from './workspace-name-setting-group';

describe('WorkspaceNameSettingGroup', () => {
  let component: WorkspaceNameSettingGroup;
  let fixture: ComponentFixture<WorkspaceNameSettingGroup>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WorkspaceNameSettingGroup],
    }).compileComponents();

    fixture = TestBed.createComponent(WorkspaceNameSettingGroup);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('name', 'Acme');
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
