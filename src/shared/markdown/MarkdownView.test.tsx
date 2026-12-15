import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { de } from '../i18n/de';
import { MarkdownView } from './MarkdownView';
import { isMediaUrl, isSafeLinkUrl, transformMarkdownUrl } from './urlPolicy';

function renderMarkdown(markdown: string): HTMLElement {
  const { container } = render(<MarkdownView markdown={markdown} />);
  return container;
}

describe('MarkdownView – formatting (F-CARD-06/07)', () => {
  it('renders emphasis, lists, headings, code and tables', () => {
    const container = renderMarkdown(
      [
        '## Titel',
        '**fett** *kursiv* ~~durch~~ `inline`',
        '- eins',
        '1. erstens',
        '',
        '| A | B |',
        '|---|---|',
        '| 1 | 2 |',
        '',
        '```',
        'block()',
        '```',
      ].join('\n'),
    );

    expect(screen.getByRole('heading', { level: 2, name: 'Titel' })).toBeVisible();
    expect(container.querySelector('strong')).toHaveTextContent('fett');
    expect(container.querySelector('em')).toHaveTextContent('kursiv');
    expect(container.querySelector('del')).toHaveTextContent('durch');
    expect(container.querySelector('ul li')).toHaveTextContent('eins');
    expect(container.querySelector('ol li')).toHaveTextContent('erstens');
    expect(screen.getByRole('table')).toBeVisible();
    expect(container.querySelector('pre code')).toHaveTextContent('block()');
  });

  it('F-CARD-07: renders inline and display formulas with KaTeX (including MathML)', () => {
    const container = renderMarkdown('Inline $a^2+b^2$ und\n\n$$\n\\frac{1}{2}\n$$');

    expect(container.querySelectorAll('.katex')).toHaveLength(2);
    expect(container.querySelector('.katex-display')).not.toBeNull();
    expect(container.querySelector('math')).not.toBeNull();
  });

  it('F-CARD-07: an invalid formula does not break the card', () => {
    const container = renderMarkdown('Kaputt $\\frac{1}{$ und Text danach');

    expect(container).toHaveTextContent('Text danach');
  });

  it('opens http(s) links in a new tab without opener', () => {
    renderMarkdown('[Quelle](https://example.org/x)');

    const link = screen.getByRole('link', { name: /Quelle/ });
    expect(link).toHaveAttribute('href', 'https://example.org/x');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });
});

describe('MarkdownView – injection (NF-SEC-04, TESTING.md §4.5)', () => {
  it('shows <script> as text and never creates a script element', () => {
    const container = renderMarkdown('<script>window.hacked = true</script>');

    expect(container.querySelector('script')).toBeNull();
    expect(container).toHaveTextContent('<script>window.hacked = true</script>');
  });

  it('does not create elements from inline HTML such as <img onerror>', () => {
    const container = renderMarkdown('Text <img src=x onerror="alert(1)"> <b>fett</b>');

    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('b')).toBeNull();
    expect(container.querySelector('[onerror]')).toBeNull();
  });

  it.each([
    '[klick](javascript:alert(1))',
    '[klick](JAVASCRIPT:alert(1))',
    '[klick](data:text/html,<script>alert(1)</script>)',
    '[klick](vbscript:msgbox)',
    '<javascript:alert(1)>',
  ])('renders %s without a clickable link', (markdown) => {
    const container = renderMarkdown(markdown);

    expect(container.querySelector('a')).toBeNull();
  });

  it('F-CARD-11: never loads external images and shows a placeholder with the alt text', () => {
    const container = renderMarkdown('![Tracker](https://evil.example/pixel.png)');

    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText(de.markdown.externalImage('Tracker'))).toBeVisible();
  });

  it('F-CARD-08: shows local media images only through the supplied blob URL', () => {
    const id = '4fad0a52-704e-40a2-be87-6d51708f9ea5';
    render(
      <MarkdownView
        markdown={`![Zelle](media:${id})`}
        mediaUrls={new Map([[id, 'blob:http://localhost/abc']])}
      />,
    );

    expect(screen.getByRole('img', { name: 'Zelle' })).toHaveAttribute(
      'src',
      'blob:http://localhost/abc',
    );
  });

  it('shows a placeholder when a local image is missing', () => {
    const container = renderMarkdown('![Zelle](media:4fad0a52-704e-40a2-be87-6d51708f9ea5)');

    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText(de.markdown.missingImage('Zelle'))).toBeVisible();
  });

  it('keeps KaTeX commands that could link or embed inert', () => {
    const container = renderMarkdown(
      '$\\href{javascript:alert(1)}{x}$ $\\includegraphics{https://evil.example/a.png}$',
    );

    expect(container.querySelector('a')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
  });
});

describe('urlPolicy', () => {
  it('allows only http(s) links and media images', () => {
    expect(isSafeLinkUrl('https://a.de')).toBe(true);
    expect(isSafeLinkUrl(' HTTP://a.de')).toBe(true);
    expect(isSafeLinkUrl('mailto:a@b.de')).toBe(false);
    expect(isSafeLinkUrl('/relative')).toBe(false);
    expect(isMediaUrl('media:abc')).toBe(true);
    expect(isMediaUrl('https://a.de/media:abc')).toBe(false);
    expect(transformMarkdownUrl('javascript:x', 'href')).toBe('');
    expect(transformMarkdownUrl('https://a.de', 'cite')).toBe('');
  });
});
