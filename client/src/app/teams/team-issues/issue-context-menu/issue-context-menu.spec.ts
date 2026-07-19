import { ComponentFixture, TestBed } from '@angular/core/testing';

import { IssueContextMenu } from './issue-context-menu';

describe('IssueContextMenu', () => {
  let component: IssueContextMenu;
  let fixture: ComponentFixture<IssueContextMenu>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [IssueContextMenu],
    }).compileComponents();

    fixture = TestBed.createComponent(IssueContextMenu);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
