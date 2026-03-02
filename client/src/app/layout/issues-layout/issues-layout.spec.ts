import { ComponentFixture, TestBed } from '@angular/core/testing';

import { IssuesLayout } from './issues-layout';

describe('IssuesLayout', () => {
  let component: IssuesLayout;
  let fixture: ComponentFixture<IssuesLayout>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IssuesLayout]
    })
    .compileComponents();

    fixture = TestBed.createComponent(IssuesLayout);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
