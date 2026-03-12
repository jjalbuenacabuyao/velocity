import { Editor } from '@_ui/editor/editor';
import { Component, computed, signal } from '@angular/core';
import { MatAutocompleteModule, MatAutocompleteSelectedEvent } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';

@Component({
  selector: 'vel-issue-form-dialog',
  imports: [
    MatDialogModule,
    MatButtonModule, 
    MatFormFieldModule, 
    MatInputModule, 
    MatSelectModule,
    MatDatepickerModule,
    MatAutocompleteModule,
    MatChipsModule,
    MatIconModule,
    Editor,
  ],
  templateUrl: './issue-form-dialog.html',
  styleUrl: './issue-form-dialog.css',
  providers: [provideNativeDateAdapter()]
})
export class IssueFormDialog {
  private readonly availableTags = [
    'Bug',
    'Feature',
    'Enhancement',
    'Frontend',
    'Backend',
    'UI',
    'API',
    'Urgent',
  ];

  protected readonly selectedTags = signal<string[]>([]);
  protected readonly tagInputValue = signal('');
  protected readonly filteredTagOptions = computed(() => {
    const query = this.tagInputValue().trim().toLowerCase();

    return this.availableTags.filter((tag) => {
      const alreadySelected = this.selectedTags().includes(tag);
      if (alreadySelected) return false;

      if (!query) return true;
      return tag.toLowerCase().includes(query);
    });
  });

  protected updateTagInput(value: string) {
    this.tagInputValue.set(value);
  }

  protected selectTag(event: MatAutocompleteSelectedEvent, input: HTMLInputElement) {
    const selectedTag = event.option.value as string;
    if (!selectedTag || this.selectedTags().includes(selectedTag)) return;

    this.selectedTags.update((prev) => [...prev, selectedTag]);
    this.tagInputValue.set('');
    input.value = '';
    event.option.deselect();
  }

  protected removeTag(tag: string) {
    this.selectedTags.update((prev) => prev.filter((selectedTag) => selectedTag !== tag));
  }
}
