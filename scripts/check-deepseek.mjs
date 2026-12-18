// Sends one tiny made-up message to DeepSeek to check the key works.
// Run: node --env-file=.env.local scripts/check-deepseek.mjs
const key = process.env.DEEPSEEK_API_KEY?.trim();
if (!key) {
  console.error('No key found. Paste it into .env.local after DEEPSEEK_API_KEY= and save the file.');
  process.exit(1);
}

const PROBLEMS = {
  401: 'DeepSeek rejected the key. Check it was copied in full.',
  402: 'The key works, but the DeepSeek account has no balance.',
  429: 'Too many requests. Wait a minute and try again.',
};

try {
  const response = await fetch('https://api.deepseek.com/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model: 'deepseek-flash',
      messages: [{ role: 'user', content: 'Reply with the single word: connected' }],
      thinking: { type: 'disabled' },
      max_tokens: 20,
    }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) {
    console.error(PROBLEMS[response.status] ?? `DeepSeek answered with an error (${response.status}).`);
    process.exit(1);
  }
  const { model, choices, usage } = await response.json();
  console.log(`Connected. Model: ${model}. Reply: ${choices[0].message.content}. Tokens used: ${usage.total_tokens}.`);
} catch (error) {
  console.error(`Could not reach DeepSeek: ${error.message}`);
  process.exit(1);
}
