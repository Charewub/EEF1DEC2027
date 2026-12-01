const dialog = document.getElementById('letter-dialog');
const body = document.getElementById('letter-scroll');
const hint = document.getElementById('letter-hint');

function updateHint() {
  const overflow = body.scrollHeight > body.clientHeight + 1;
  body.tabIndex = overflow ? 0 : -1;
  hint.hidden = !overflow || body.scrollTop + body.clientHeight >= body.scrollHeight - 2;
}

body.addEventListener('scroll', updateHint, {passive: true});
new ResizeObserver(() => { if (dialog.open) updateHint(); }).observe(body);
document.fonts?.ready.then(() => { if (dialog.open) updateHint(); });

export function openLetter(letter) {
  if (dialog.open) return;
  document.getElementById('letter-message').textContent = letter.message;
  document.getElementById('letter-author').textContent =
    ['จาก ' + letter.name, letter.office].filter(Boolean).join(' · ');
  dialog.showModal();
  body.scrollTop = 0;
  updateHint();
}
