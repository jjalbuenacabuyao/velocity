import { ChangeDetectionStrategy, Component, model } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';

@Component({
  selector: 'vel-member-search',
  imports: [MatFormFieldModule, MatInputModule, MatIconModule, MatButtonModule],
  templateUrl: './member-search.html',
  styleUrl: './member-search.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MemberSearch {
  readonly query = model('');

  updateQuery(value: string) {
    this.query.set(value);
  }

  clearQuery() {
    this.query.set('');
  }
}
