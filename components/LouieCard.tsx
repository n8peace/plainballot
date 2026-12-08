export const LOUIE_HEADING = "Get the day's news at 7am ET";
export const LOUIE_LINE = 'Louie is a free weekday morning email.';
export const LOUIE_LINK_TEXT = 'Get Louie';
export const LOUIE_URL = 'https://louietheemail.com/?ct=ballot-card';

export function LouieCard() {
  return (
    <section className="louie-card">
      <h2>{LOUIE_HEADING}</h2>
      <p>{LOUIE_LINE}</p>
      <a className="pp-btn" href={LOUIE_URL}>{LOUIE_LINK_TEXT}</a>
    </section>
  );
}
