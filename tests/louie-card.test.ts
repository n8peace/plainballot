import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LOUIE_HEADING, LOUIE_LINE, LOUIE_LINK_TEXT, LOUIE_URL } from '../components/LouieCard';

const component = readFileSync('components/LouieCard.tsx', 'utf8');
const renderers = [
  'components/Paper.tsx',
  'app/next-ballot/page.tsx',
  'app/elections/2027/page.tsx',
];

describe('Louie card', () => {
  it('has the exact copy and campaign URL', () => {
    expect(LOUIE_HEADING).toBe("Get the day's news at 7am ET");
    expect(LOUIE_LINE).toBe('Louie is a free weekday morning email.');
    expect(LOUIE_LINK_TEXT).toBe('Get Louie');

    const url = new URL(LOUIE_URL);
    expect(url.hostname).toBe('louietheemail.com');
    expect(url.searchParams.get('ct')).toBe('ballot-card');
    expect([...url.searchParams]).toEqual([['ct', 'ballot-card']]);
  });

  it('renders the constants in a plain link', () => {
    expect(component).toContain('<h2>{LOUIE_HEADING}</h2>');
    expect(component).toContain('<p>{LOUIE_LINE}</p>');
    expect(component).toContain('<a className="pp-btn" href={LOUIE_URL}>{LOUIE_LINK_TEXT}</a>');
  });

  it('is rendered in all three requested locations', () => {
    for (const file of renderers) {
      const source = readFileSync(file, 'utf8');
      expect(source, file).toMatch(/import \{ LouieCard \} from '(@\/components|\.)\/LouieCard';/);
      expect(source.match(/<LouieCard \/>/g), file).toHaveLength(1);
    }
  });
});
