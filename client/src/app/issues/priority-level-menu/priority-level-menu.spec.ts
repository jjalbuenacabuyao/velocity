import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PriorityLevelMenu } from './priority-level-menu';

describe('PriorityLevelMenu', () => {
  let component: PriorityLevelMenu;
  let fixture: ComponentFixture<PriorityLevelMenu>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PriorityLevelMenu]
    })
    .compileComponents();

    fixture = TestBed.createComponent(PriorityLevelMenu);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
