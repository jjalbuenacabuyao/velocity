import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form } from '@angular/forms/signals';
import { whitespace } from '../whitespace-validator';

type Model = { title: string };

function buildForm(initial = '', options?: { message: string }) {
  const model = signal<Model>({ title: initial });
  const titleForm = TestBed.runInInjectionContext(() =>
    form(model, (schemaPath) => whitespace(schemaPath.title, options)),
  );

  return { model, titleForm };
}

function errorsFor(
  titleForm: ReturnType<typeof buildForm>['titleForm'],
): { kind?: string; message?: string }[] {
  return titleForm.title().errors() as { kind?: string; message?: string }[];
}

describe('whitespace', () => {
  it('accepts an empty string, leaving "required" to report it', () => {
    // Reporting both "required" and "whitespace" for the same empty field
    // would double up the error list, so this validator deliberately opts out.
    const { titleForm } = buildForm('');

    expect(errorsFor(titleForm)).toEqual([]);
  });

  it('accepts a value with real content', () => {
    const { titleForm } = buildForm('Sprint 1');

    expect(errorsFor(titleForm)).toEqual([]);
  });

  it('accepts content padded with whitespace', () => {
    const { titleForm } = buildForm('  Sprint 1  ');

    expect(errorsFor(titleForm)).toEqual([]);
  });

  it('rejects a value that is only whitespace', () => {
    const { titleForm } = buildForm('   ');
    const [error] = errorsFor(titleForm);

    expect(error.kind).toBe('whitespace');
    expect(error.message).toBe('Input must not be whitespace');
  });

  it('rejects tabs and newlines too', () => {
    for (const value of ['\t', '\n', ' \t\n ']) {
      expect(errorsFor(buildForm(value).titleForm)).toHaveLength(1);
    }
  });

  it('uses a caller-supplied message', () => {
    const { titleForm } = buildForm('   ', {
      message: 'Title cannot be an empty space',
    });

    expect(errorsFor(titleForm)[0].message).toBe(
      'Title cannot be an empty space',
    );
  });

  it('re-evaluates as the value changes', () => {
    const { model, titleForm } = buildForm('  ');
    expect(errorsFor(titleForm)).toHaveLength(1);

    model.set({ title: 'Now valid' });
    expect(errorsFor(titleForm)).toEqual([]);

    model.set({ title: '     ' });
    expect(errorsFor(titleForm)).toHaveLength(1);
  });
});
