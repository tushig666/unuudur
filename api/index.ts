import { createApp } from '../server/app.ts';

// Disable Vercel's default body parser so Express handles both JSON and raw binary image streams.
export const config = {
  api: {
    bodyParser: false,
  },
};

const app = createApp();

export default app;
