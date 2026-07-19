import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SaveSprintViewDialog } from './save-sprint-view-dialog';

describe('SaveSprintViewDialog', () => {
  let component: SaveSprintViewDialog;
  let fixture: ComponentFixture<SaveSprintViewDialog>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SaveSprintViewDialog],
    }).compileComponents();

    fixture = TestBed.createComponent(SaveSprintViewDialog);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('settings', { subGrouping: 'none' });
    fixture.componentRef.setInput('filters', []);
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
