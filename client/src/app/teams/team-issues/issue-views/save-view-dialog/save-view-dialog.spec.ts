import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SaveViewDialog } from './save-view-dialog';

describe('SaveViewDialog', () => {
  let component: SaveViewDialog;
  let fixture: ComponentFixture<SaveViewDialog>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SaveViewDialog],
    }).compileComponents();

    fixture = TestBed.createComponent(SaveViewDialog);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('settings', {
      viewMode: 'list',
      grouping: 'status',
      subGrouping: 'none',
    });
    fixture.componentRef.setInput('filters', []);
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
