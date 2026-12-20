// Test only, preloaded into the app server by explorerAi.e2e.mjs: answers the
// calls to OpenRouter locally, so that no test reaches the network or needs a
// key, and records the bodies sent in the file named by FAKE_OPENROUTER_LOG.
const fs = require('node:fs');

const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = String(input instanceof Request ? input.url : input);
  if (!url.startsWith('https://openrouter.ai/')) {
    return realFetch(input, init);
  }
  if (url.endsWith('/models')) {
    const data = [
      { id: 'test/fake-model:free', name: 'Fake', pricing: { prompt: '0', completion: '0' } },
    ];
    return new Response(JSON.stringify({ data }), { status: 200 });
  }
  fs.appendFileSync(process.env.FAKE_OPENROUTER_LOG, `${init.body}\n`);
  const { messages } = JSON.parse(init.body);
  const focus = /Selected element of the validation map: ([^.]*)\./.exec(messages[1].content);
  const content = `FAKE EXPLANATION about ${focus ? focus[1] : 'nothing'}`;
  return new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 });
};
