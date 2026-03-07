import { ComponentFixture, TestBed } from '@angular/core/testing';

import { WorklogForm } from './worklog-form';

describe('WorklogForm', () => {
  let component: WorklogForm;
  let fixture: ComponentFixture<WorklogForm>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WorklogForm]
    })
    .compileComponents();

    fixture = TestBed.createComponent(WorklogForm);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
