import { ComponentFixture, TestBed } from '@angular/core/testing';

import { StatusMenu } from './status-menu';

describe('StatusMenu', () => {
  let component: StatusMenu;
  let fixture: ComponentFixture<StatusMenu>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StatusMenu]
    })
    .compileComponents();

    fixture = TestBed.createComponent(StatusMenu);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
