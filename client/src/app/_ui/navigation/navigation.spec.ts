import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';

import { Navigation } from './navigation';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';

describe('NavigationComponent', () => {
  let component: Navigation;
  let fixture: ComponentFixture<Navigation>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [Navigation],
      imports: [MatButtonModule, MatIconModule, MatListModule, MatSidenavModule, MatToolbarModule],
    });
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(Navigation);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should compile', () => {
    expect(component).toBeTruthy();
  });
});
