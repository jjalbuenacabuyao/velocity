import { ComponentFixture, TestBed } from '@angular/core/testing';

import { IssueMenu } from './issue-menu';

describe('IssueMenu', () => {
  let component: IssueMenu;
  let fixture: ComponentFixture<IssueMenu>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IssueMenu]
    })
    .compileComponents();

    fixture = TestBed.createComponent(IssueMenu);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
