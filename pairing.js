export function makePairs(entries, random = Math.random) {
  const shuffled = [...entries];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.length < 2 ? [] : shuffled.map((sender, i) => ({
    sender, recipient: shuffled[(i + 1) % shuffled.length]
  }));
}
