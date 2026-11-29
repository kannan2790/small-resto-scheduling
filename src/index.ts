// Entry point for GCP Cloud Run functions (Functions Framework).
// Deploy with: gcloud functions deploy ... --entry-point=app (see docs/gcp.md, Day 2)
import { http } from '@google-cloud/functions-framework';
import { app } from './app.js';

http('app', app as Parameters<typeof http>[1]);

export { app };
