'use client';

export function CopyBallotBox({ snippet }: { snippet: string }) {
  return <button type="button" onClick={async (event) => {
    const button = event.currentTarget;
    try {
      await navigator.clipboard.writeText(snippet);
      button.textContent = 'Copied';
    } catch { button.textContent = 'Select the code below to copy'; }
  }} className="pp-btn">Copy the code</button>;
}
