/** Starts the HTTP server: `npm run dev` or `npm start`. */
import { createApp } from './app';
import { config } from './config';

createApp({ staticDir: config.staticDir }).listen(config.port, () => {
  console.log(`API listening on http://localhost:${config.port}`);
});
