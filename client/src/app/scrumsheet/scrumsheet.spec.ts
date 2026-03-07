import { ComponentFixture, TestBed } from '@angular/core/testing';

import { Scrumsheet } from './scrumsheet';

describe('Scrumsheet', () => {
  let component: Scrumsheet;
  let fixture: ComponentFixture<Scrumsheet>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Scrumsheet]
    })
    .compileComponents();

    fixture = TestBed.createComponent(Scrumsheet);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
