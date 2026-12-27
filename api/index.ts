import express from 'express';
import {
  crmRouter,
  corsMiddleware,
  DEFAULT_CRM_BASE_URL,
  getCrmBaseUrl,
  STREAMNEST_SUBSCRIBERS,
  PLAN_PRICING,
  parseNumberWithDefault,
  generateChurnCsvString,
  writeChurnCsvFile,
  scoreSubscriberLive,
  requireAdminToken,
} from '../server/crm.ts';
import type {
  SubscriberMetrics,
  ChurnPredictionResult,
} from '../server/crm.ts';

const app = express();
app.use(express.json({ limit: '100kb' }));
app.use(corsMiddleware);

// Mount CRM routes under both /api and root /
app.use('/api', crmRouter);
app.use('/', crmRouter);

export {
  crmRouter,
  corsMiddleware,
  DEFAULT_CRM_BASE_URL,
  getCrmBaseUrl,
  STREAMNEST_SUBSCRIBERS,
  PLAN_PRICING,
  parseNumberWithDefault,
  generateChurnCsvString,
  writeChurnCsvFile,
  scoreSubscriberLive,
  requireAdminToken,
};

export type {
  SubscriberMetrics,
  ChurnPredictionResult,
};

export default app;
