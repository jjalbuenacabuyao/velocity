import { PlainTextPipe } from '../plain-text-pipe';

describe('PlainTextPipe', () => {
  const pipe = new PlainTextPipe();

  it('returns an empty string for empty input', () => {
    expect(pipe.transform(null)).toBe('');
    expect(pipe.transform(undefined)).toBe('');
    expect(pipe.transform('')).toBe('');
  });

  it('strips markup down to its text', () => {
    expect(pipe.transform('<p>Hello <strong>world</strong></p>')).toBe(
      'Hello world',
    );
  });

  it('inserts a space where block elements ended', () => {
    // Without this, "OneTwo" would read as a single word.
    expect(pipe.transform('<p>One</p><p>Two</p>')).toBe('One Two');
    expect(pipe.transform('<li>One</li><li>Two</li>')).toBe('One Two');
    expect(pipe.transform('<h1>Title</h1><div>Body</div>')).toBe('Title Body');
    expect(pipe.transform('<blockquote>Quote</blockquote><p>After</p>')).toBe(
      'Quote After',
    );
    // vel-editor emits code blocks as <pre class="code-block"><code>…</code></pre>.
    expect(
      pipe.transform(
        '<pre class="code-block"><code>const a = 1;</code></pre><p>After</p>',
      ),
    ).toBe('const a = 1; After');
  });

  it('turns line breaks into spaces, in every spelling', () => {
    expect(pipe.transform('One<br>Two<br/>Three<BR />Four')).toBe(
      'One Two Three Four',
    );
  });

  it('collapses runs of whitespace and trims the result', () => {
    expect(pipe.transform('  <p>  Lots   of\n\n space  </p>  ')).toBe(
      'Lots of space',
    );
  });

  it('decodes HTML entities', () => {
    expect(pipe.transform('<p>a &amp; b &lt;c&gt;</p>')).toBe('a & b <c>');
    expect(pipe.transform('<p>a&nbsp;b</p>')).toBe('a b');
  });

  it('drops script and style content along with the tags', () => {
    expect(pipe.transform('<p>Visible</p><script>alert(1)</script>')).toBe(
      'Visible alert(1)',
    );
  });

  it('returns plain text unchanged', () => {
    expect(pipe.transform('Just text')).toBe('Just text');
  });

  it('tolerates malformed markup', () => {
    expect(pipe.transform('<p>Unclosed')).toBe('Unclosed');
    expect(pipe.transform('<p>Mismatched</div>')).toBe('Mismatched');
    // Stray angle brackets are not a tag, so they survive as literal text.
    expect(pipe.transform('<<>>text')).toBe('<<>>text');
  });

  it('yields an empty string for markup with no text at all', () => {
    expect(pipe.transform('<p></p><br />')).toBe('');
  });
});
