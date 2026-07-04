import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { RouteProgressBar } from './route-progress-bar';

describe('RouteProgressBar', () => {
  let component: RouteProgressBar;
  let fixture: ComponentFixture<RouteProgressBar>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RouteProgressBar],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(RouteProgressBar);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
