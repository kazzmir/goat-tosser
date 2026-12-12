export function createScoreReveal(panel: HTMLElement) {
  const caption = panel.querySelector<HTMLElement>('.score-reveal-caption')!;
  const number = panel.querySelector<HTMLElement>('.score-reveal-number')!;
  const hide = () => { panel.hidden = true; };

  panel.addEventListener('animationend', event => {
    if (event.target === panel && event.animationName === 'score-reveal-fade') hide();
  });

  function show(points: number, theoreticalMaximum: number) {
    const high = points > theoreticalMaximum * .5;
    panel.classList.toggle('high', high);
    caption.textContent = high ? 'HIGH TOSS' : 'TOSS SCORE';
    if (high) {
      number.replaceChildren(...Array.from(String(points), (value, i) => {
        const digit = document.createElement('span');
        digit.className = 'score-digit';
        digit.textContent = value;
        digit.style.setProperty('--stamp-delay', `${i * 75}ms`);
        digit.style.setProperty('--stamp-angle', i % 2 === 0 ? '-11deg' : '10deg');
        return digit;
      }));
    } else {
      number.textContent = String(points);
    }
    panel.hidden = false;
  }

  return { show, hide };
}
