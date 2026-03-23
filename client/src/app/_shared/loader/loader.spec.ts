import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Loader } from './loader';

describe('Loader', () => {
  let component: Loader;
  let fixture: ComponentFixture<Loader>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Loader],
    }).compileComponents();

    fixture = TestBed.createComponent(Loader);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render an accessible expressive loader', () => {
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('[role="status"]')?.getAttribute('aria-label')).toBe('Loading');
    expect(element.querySelector('svg')).toBeTruthy();
    expect(element.querySelector('rect')).toBeTruthy();
    expect(element.querySelector('path')).toBeTruthy();
  });
});
