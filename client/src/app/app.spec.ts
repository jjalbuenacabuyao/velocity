import { TestBed } from '@angular/core/testing';
import { ThemeStore } from '@_shared/ui-widgets/theme/theme';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);

    expect(fixture.componentInstance).toBeTruthy();
  });

  it('renders the router outlet and the shell chrome', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelector('router-outlet')).not.toBeNull();
    expect(compiled.querySelector('vel-route-progress-bar')).not.toBeNull();
    expect(compiled.querySelector('hlm-toaster')).not.toBeNull();
  });

  it('mirrors the stored theme onto the document root', async () => {
    const themeStore = TestBed.inject(ThemeStore);
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();

    themeStore.override.set('dark');
    await fixture.whenStable();
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    themeStore.override.set('light');
    await fixture.whenStable();
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });
});
