const descriptions = [
  'The Decentralized Ledger. Proof of Work and mining statistics in a browser simulator.',
  'Each tab builds a block from transactions and the previous hash, tries different nonces and shares the valid block through BroadcastChannel.',
  'At 12 bits, mean times over 50 searches per implementation were 1.33 ms for JavaScript and 15.97 ms for Web Crypto, with distinct inputs.',
  'We measured 900 completed searches, three local arrival logs and 1,350 branch races.',
  'The probability of success is 2 to the power of minus d. At 16 bits it is 1 in 65,536.',
  'Mean attempts observed versus expected at 12, 14, 16 and 18 bits were 4,255 versus 4,096, 14,831 versus 16,384, 67,578 versus 65,536 and 270,614 versus 262,144.',
  'Of 300 searches per difficulty, 136, 40 and 13 finished within 10,000 attempts at 14, 16 and 18 bits respectively.',
  'Observed cumulative curves closely follow the model. Discrete KS p-values at 14, 16 and 18 bits are 0.178, 0.677 and 0.300.',
  'At 18 bits, Alice and Dave averaged about 240,000 attempts each. Mean times were 11.92 seconds and 2.37 seconds.',
  'At 14 bits, Erin completed 82 of 100 searches in the first batch. Median time for those searches was 3 milliseconds.',
  'At 18 bits, Frank, Grace and Ivan recorded mean arrival intervals of 420.59, 418.06 and 423.05 ms, close to the predicted 422.81 ms.',
  'At 16 bits, between 31.1 and 45.2 percent of intervals lasted at most 20 ms, compared with a prediction of 17.2 percent.',
  'Carol starts two blocks behind. The race ends when she is one block ahead or five blocks behind.',
  'At 20,000, 100,000 and 500,000 hashes per second, Carol overtook 5, 67 and 395 times out of 450. Predicted counts were about 5, 156 and 413.',
  'At the middle speed, larger starting deficits yielded 46, 17 and 4 overtakes. At the highest speed, larger give-up margins yielded 102, 145 and 148 overtakes per 150 trials.',
  'Carol took the lead in 467 trials. Her copy still contained the published block in 390 cases. Network-wide adoption would require synchronized checks.'
];
const deck = document.querySelector('.deck');
const slide = document.querySelector('#slide');
const previous = document.querySelector('#prev');
const next = document.querySelector('#next');
const full = document.querySelector('#full');
const counter = document.querySelector('#counter');
let current = 1;

function display(number) {
  current = Math.min(descriptions.length, Math.max(1, number));
  slide.src = 'slides/' + current + '.webp';
  slide.alt = descriptions[current - 1];
  counter.textContent = current + ' / ' + descriptions.length;
  previous.disabled = current === 1;
  next.disabled = current === descriptions.length;
}
previous.addEventListener('click', () => display(current - 1));
next.addEventListener('click', () => display(current + 1));
document.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.key === 'ArrowLeft') display(current - 1);
  if (event.key === 'ArrowRight') display(current + 1);
});
let start;
slide.addEventListener('touchstart', event => {
  start = event.touches.length === 1 ? event.touches[0] : null;
}, {passive: true});
slide.addEventListener('touchend', event => {
  if (!start) return;
  const end = event.changedTouches[0];
  const distance = end.clientX - start.clientX;
  if (Math.abs(distance) > Math.max(45, Math.abs(end.clientY - start.clientY))) {
    display(current + (distance < 0 ? 1 : -1));
  }
  start = null;
});
if (document.fullscreenEnabled && deck.requestFullscreen) {
  full.hidden = false;
  full.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await deck.requestFullscreen();
    } catch {
      full.hidden = true;
    }
  });
  document.addEventListener('fullscreenchange', () => {
    full.textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen';
  });
}
document.querySelector('.toolbar').hidden = false;
