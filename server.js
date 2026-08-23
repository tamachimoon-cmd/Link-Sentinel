import { createLinkSentinelServer } from './src/app.js';

const host = process.env.HOST ?? '0.0.0.0';
const port = Number.parseInt(process.env.PORT ?? '3000', 10);
const server = createLinkSentinelServer();

server.listen(port, host, () => {
  console.log(`Link Sentinel disponível em http://${host}:${port}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
