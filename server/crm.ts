import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';

export const DEFAULT_CRM_BASE_URL = 'https://behaviour-pridection-intervention.vercel.app';

export function getCrmBaseUrl(): string {
  const envUrl = process.env.CRM_BASE_URL;
  return envUrl && envUrl.trim() ? envUrl.trim().replace(/\/$/, '') : DEFAULT_CRM_BASE_URL;
}

export interface SubscriberMetrics {
  customer_id: string;
  tenure: number;
  plan: 'Basic' | 'Standard' | 'Premium';
  monthly_price: number;
  watch_hours_last_30_days: number;
  inactivity_days: number;
  support_tickets: number;
  payment_declines: number;
  subscription_plan?: 'Basic' | 'Standard' | 'Premium';
  days_since_last_watch?: number;
  customer_support_tickets?: number;
  payment_failures?: number;
  tenure_months?: number;
  number_of_devices?: number;
  number_of_profiles?: number;
  downloads_count?: number;
  free_trial_converted?: 'Yes' | 'No';
  name?: string;
  email?: string;
}

export interface ChurnPredictionResult {
  customer_id: string;
  churn_probability: number;
  churn_probability_pct: string;
  risk_tier: 'Critical' | 'High' | 'Moderate' | 'Low';
  predicted_churn: boolean;
  source: 'live' | 'heuristic';
  top_risk_drivers?: Array<{ feature: string; impact: number }>;
  top_protective_factors?: Array<{ feature: string; impact: number }>;
  suggested_interventions?: Array<{ title: string; urgency: string; description: string }>;
  explanation_summary?: string;
}

export const PLAN_PRICING: Record<'Basic' | 'Standard' | 'Premium', number> = {
  Basic: 99,
  Standard: 199,
  Premium: 299,
};

export const STREAMNEST_SUBSCRIBERS: SubscriberMetrics[] = [
  {
    customer_id: 'CUST-84920',
    name: 'Demo User',
    email: 'demo@example.com',
    tenure: 8,
    tenure_months: 8,
    plan: 'Standard',
    subscription_plan: 'Standard',
    monthly_price: 199,
    watch_hours_last_30_days: 18.5,
    inactivity_days: 10,
    days_since_last_watch: 10,
    support_tickets: 0,
    customer_support_tickets: 0,
    payment_declines: 0,
    payment_failures: 0,
    number_of_devices: 2,
    number_of_profiles: 3,
    downloads_count: 2,
    free_trial_converted: 'Yes',
  },
  {
    customer_id: 'CUST-39184',
    name: 'Vikram Malhotra',
    email: 'vikram.m@streamnest.in',
    tenure: 9,
    tenure_months: 9,
    plan: 'Premium',
    subscription_plan: 'Premium',
    monthly_price: 299,
    watch_hours_last_30_days: 55.0,
    inactivity_days: 2,
    days_since_last_watch: 2,
    support_tickets: 0,
    customer_support_tickets: 0,
    payment_declines: 0,
    payment_failures: 0,
    number_of_devices: 4,
    number_of_profiles: 2,
    downloads_count: 8,
    free_trial_converted: 'Yes',
  },
  {
    customer_id: 'CUST-55209',
    name: 'Ananya Verma',
    email: 'ananya.v@streamnest.in',
    tenure: 6,
    tenure_months: 6,
    plan: 'Basic',
    subscription_plan: 'Basic',
    monthly_price: 99,
    watch_hours_last_30_days: 2.5,
    inactivity_days: 28,
    days_since_last_watch: 28,
    support_tickets: 3,
    customer_support_tickets: 3,
    payment_declines: 1,
    payment_failures: 1,
    number_of_devices: 1,
    number_of_profiles: 1,
    downloads_count: 0,
    free_trial_converted: 'No',
  },
  {
    customer_id: 'CUST-77102',
    name: 'Rohan Mehra',
    email: 'rohan.mehra@example.com',
    tenure: 2,
    tenure_months: 2,
    plan: 'Basic',
    subscription_plan: 'Basic',
    monthly_price: 99,
    watch_hours_last_30_days: 0.8,
    inactivity_days: 42,
    days_since_last_watch: 42,
    support_tickets: 4,
    customer_support_tickets: 4,
    payment_declines: 2,
    payment_failures: 2,
    number_of_devices: 1,
    number_of_profiles: 1,
    downloads_count: 0,
    free_trial_converted: 'No',
  },
  {
    customer_id: 'CUST-92811',
    name: 'Pooja Rao',
    email: 'pooja.rao@example.com',
    tenure: 7,
    tenure_months: 7,
    plan: 'Standard',
    subscription_plan: 'Standard',
    monthly_price: 199,
    watch_hours_last_30_days: 22.4,
    inactivity_days: 5,
    days_since_last_watch: 5,
    support_tickets: 1,
    customer_support_tickets: 1,
    payment_declines: 0,
    payment_failures: 0,
    number_of_devices: 2,
    number_of_profiles: 2,
    downloads_count: 3,
    free_trial_converted: 'Yes',
  },
  {
    customer_id: 'CUST-10482',
    name: 'Deepak Kumar',
    email: 'deepak.k@example.com',
    tenure: 14,
    tenure_months: 14,
    plan: 'Premium',
    subscription_plan: 'Premium',
    monthly_price: 299,
    watch_hours_last_30_days: 42.0,
    inactivity_days: 3,
    days_since_last_watch: 3,
    support_tickets: 0,
    customer_support_tickets: 0,
    payment_declines: 0,
    payment_failures: 0,
    number_of_devices: 4,
    number_of_profiles: 4,
    downloads_count: 6,
    free_trial_converted: 'Yes',
  },
  {
    customer_id: 'CUST-63914',
    name: 'Sneha Patel',
    email: 'sneha.patel@example.com',
    tenure: 3,
    tenure_months: 3,
    plan: 'Basic',
    subscription_plan: 'Basic',
    monthly_price: 99,
    watch_hours_last_30_days: 1.2,
    inactivity_days: 35,
    days_since_last_watch: 35,
    support_tickets: 2,
    customer_support_tickets: 2,
    payment_declines: 1,
    payment_failures: 1,
    number_of_devices: 1,
    number_of_profiles: 1,
    downloads_count: 0,
    free_trial_converted: 'No',
  },
  {
    customer_id: 'CUST-48201',
    name: 'Karthik Nair',
    email: 'karthik.n@example.com',
    tenure: 11,
    tenure_months: 11,
    plan: 'Standard',
    subscription_plan: 'Standard',
    monthly_price: 199,
    watch_hours_last_30_days: 31.5,
    inactivity_days: 1,
    days_since_last_watch: 1,
    support_tickets: 0,
    customer_support_tickets: 0,
    payment_declines: 0,
    payment_failures: 0,
    number_of_devices: 2,
    number_of_profiles: 2,
    downloads_count: 5,
    free_trial_converted: 'Yes',
  },
];

export function parseNumberWithDefault(val: unknown, fallback: number): number {
  if (val === null || val === undefined || val === '') return fallback;
  const num = typeof val === 'number' ? val : Number(val);
  return Number.isNaN(num) ? fallback : num;
}

export function generateChurnCsvString(subscribers: SubscriberMetrics[] = STREAMNEST_SUBSCRIBERS): string {
  const headers = [
    'customer_id',
    'tenure',
    'plan',
    'monthly_price',
    'watch_hours_last_30_days',
    'inactivity_days',
    'support_tickets',
    'payment_declines',
  ];

  const rows = subscribers.map(s => {
    const tenureVal = parseNumberWithDefault(s.tenure ?? s.tenure_months, 0);
    const planVal = s.plan ?? s.subscription_plan ?? 'Basic';
    const priceVal = parseNumberWithDefault(s.monthly_price, 99).toFixed(2);
    const watchHoursVal = parseNumberWithDefault(s.watch_hours_last_30_days, 0).toFixed(1);
    const inactivityVal = parseNumberWithDefault(s.inactivity_days ?? s.days_since_last_watch, 0);
    const ticketsVal = parseNumberWithDefault(s.support_tickets ?? s.customer_support_tickets, 0);
    const declinesVal = parseNumberWithDefault(s.payment_declines ?? s.payment_failures, 0);

    return [
      s.customer_id,
      tenureVal,
      planVal,
      priceVal,
      watchHoursVal,
      inactivityVal,
      ticketsVal,
      declinesVal,
    ].join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}

export function writeChurnCsvFile(
  filePath: string = path.resolve(process.cwd(), 'churn_subscribers_batch.csv'),
  subscribers: SubscriberMetrics[] = STREAMNEST_SUBSCRIBERS
): string {
  const csvContent = generateChurnCsvString(subscribers);
  fs.writeFileSync(filePath, csvContent, 'utf-8');
  return filePath;
}

export async function scoreSubscriberLive(
  metrics: SubscriberMetrics,
  baseUrl: string = getCrmBaseUrl(),
  maxRetries: number = 2
): Promise<ChurnPredictionResult> {
  const planVal = metrics.plan ?? metrics.subscription_plan ?? 'Standard';
  const tenureVal = parseNumberWithDefault(metrics.tenure ?? metrics.tenure_months, 8);
  const inactiveVal = parseNumberWithDefault(metrics.inactivity_days ?? metrics.days_since_last_watch, 10);
  const supportVal = parseNumberWithDefault(metrics.support_tickets ?? metrics.customer_support_tickets, 0);
  const paymentVal = parseNumberWithDefault(metrics.payment_declines ?? metrics.payment_failures, 0);
  const watchHoursVal = parseNumberWithDefault(metrics.watch_hours_last_30_days, 18.5);
  const monthlyPriceVal = parseNumberWithDefault(metrics.monthly_price, 199);
  const devicesVal = parseNumberWithDefault(metrics.number_of_devices, 2);
  const profilesVal = parseNumberWithDefault(metrics.number_of_profiles, 3);
  const downloadsVal = parseNumberWithDefault(metrics.downloads_count, 2);

  const payload = {
    customer_id: metrics.customer_id,
    subscription_plan: planVal,
    monthly_price: monthlyPriceVal,
    tenure_months: tenureVal,
    free_trial_converted: metrics.free_trial_converted ?? 'Yes',
    watch_hours_last_30_days: watchHoursVal,
    days_since_last_watch: inactiveVal,
    customer_support_tickets: supportVal,
    payment_failures: paymentVal,
    number_of_devices: devicesVal,
    number_of_profiles: profilesVal,
    downloads_count: downloadsVal,
  };

  const targetEndpoint = baseUrl.replace(/\/$/, '');

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(`${targetEndpoint}/predict`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (response.ok) {
        const data = (await response.json()) as ChurnPredictionResult;
        return {
          ...data,
          source: 'live',
        };
      }
    } catch {
      if (attempt < maxRetries) {
        await new Promise(resolve => setTimeout(resolve, 400 * (attempt + 1)));
      }
    }
  }

  console.warn('[scoreSubscriberLive] Remote CRM inference failed or returned non-OK. Engaging fallback heuristic.');

  // Fallback heuristic scoring if remote ML endpoint is unreachable
  const churnScore = Math.min(
    0.95,
    Math.max(
      0.05,
      (inactiveVal / 60) * 0.45 +
      (supportVal / 5) * 0.25 +
      (paymentVal / 3) * 0.20 +
      (tenureVal < 4 ? 0.15 : -0.1)
    )
  );

  const riskTier: 'Critical' | 'High' | 'Moderate' | 'Low' =
    churnScore >= 0.7 ? 'Critical' : churnScore >= 0.45 ? 'High' : churnScore >= 0.25 ? 'Moderate' : 'Low';

  return {
    customer_id: metrics.customer_id,
    churn_probability: Math.round(churnScore * 100) / 100,
    churn_probability_pct: `${Math.round(churnScore * 100)}%`,
    risk_tier: riskTier,
    predicted_churn: churnScore >= 0.5,
    source: 'heuristic',
    top_risk_drivers: [
      { feature: 'watch_hours_last_30_days', impact: Number((0.85 * (1 - Math.min(1, watchHoursVal / 40))).toFixed(2)) },
      { feature: 'days_since_last_watch', impact: Number((0.55 * Math.min(1, inactiveVal / 30)).toFixed(2)) },
      { feature: 'tenure_months', impact: Number((0.25 * (1 - Math.min(1, tenureVal / 12))).toFixed(2)) },
    ],
    top_protective_factors: [
      { feature: `subscription_plan_${planVal}`, impact: -0.32 },
      { feature: 'free_trial_converted_Yes', impact: -0.30 },
    ],
    suggested_interventions: [
      {
        title: 'Personalized Content Discovery Push',
        urgency: churnScore > 0.6 ? 'High' : 'Medium',
        description: `Subscriber has ${inactiveVal} days of inactivity with ${watchHoursVal}h watched. Re-engage with personalized recommendations.`,
      },
    ],
  };
}

export function corsMiddleware(req: Request, res: Response, next: NextFunction) {
  const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map(o => o.trim())
    .filter(Boolean);

  const origin = req.headers.origin;

  if (origin && allowedOrigins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, PUT, DELETE');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Accept, Authorization, X-Client-Source');
  }

  if (req.method === 'OPTIONS') {
    if (origin && allowedOrigins.includes(origin)) {
      return res.status(204).end();
    }
    if (origin) {
      return res.status(403).end();
    }
    return res.status(204).end();
  }
  next();
}

export function requireAdminToken(req: Request, res: Response, next: NextFunction) {
  const adminToken = process.env.ADMIN_TOKEN;
  const authHeader = req.headers.authorization;

  if (!adminToken || !authHeader || authHeader !== `Bearer ${adminToken}`) {
    return res.status(401).json({
      status: 'error',
      message: 'Unauthorized: Valid Admin Bearer token required',
    });
  }
  next();
}

export function validatePredictBody(req: Request, res: Response, next: NextFunction) {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return res.status(400).json({ error: 'Invalid request body: expected JSON object' });
  }
  if (req.body.customer_id && (typeof req.body.customer_id !== 'string' || req.body.customer_id.length > 64)) {
    return res.status(400).json({ error: 'Invalid customer_id: must be string up to 64 chars' });
  }
  next();
}

export function validateTelemetryBody(req: Request, res: Response, next: NextFunction) {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return res.status(400).json({ error: 'Invalid request body: expected JSON object' });
  }
  const eventType = req.body.event_type ?? req.body.eventType;
  if (!eventType || typeof eventType !== 'string' || !eventType.trim() || eventType.length > 100) {
    return res.status(400).json({ error: 'Invalid event_type: non-empty string up to 100 chars required' });
  }
  if (req.body.customer_id && (typeof req.body.customer_id !== 'string' || req.body.customer_id.length > 64)) {
    return res.status(400).json({ error: 'Invalid customer_id: must be string up to 64 chars' });
  }
  next();
}

export const crmRouter = express.Router();

// CRM Batch CSV Download Endpoint - Protected with Admin Token
crmRouter.get('/crm/csv', requireAdminToken, (_req: Request, res: Response) => {
  const csvContent = generateChurnCsvString();
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="churn_subscribers_batch.csv"');
  res.status(200).send(csvContent);
});

// CRM Subscribers JSON Endpoint - Protected with Admin Token
crmRouter.get('/crm/subscribers', requireAdminToken, (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'success',
    total: STREAMNEST_SUBSCRIBERS.length,
    subscribers: STREAMNEST_SUBSCRIBERS,
  });
});

// CRM Proxy Ping / Health Endpoint - Reads CRM_BASE_URL only
crmRouter.all(['/crm/ping', '/ping'], async (_req: Request, res: Response) => {
  const targetUrl = getCrmBaseUrl();
  const startTime = Date.now();

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    let upstreamStatus = 200;
    let ok = true;
    try {
      const headRes = await fetch(`${targetUrl}/`, {
        method: 'HEAD',
        signal: controller.signal,
      });
      upstreamStatus = headRes.status;
      ok = headRes.ok || headRes.status === 200 || headRes.status === 405 || headRes.status === 404 || headRes.status === 401;
    } catch {
      const getRes = await fetch(`${targetUrl}/`, {
        method: 'GET',
        signal: controller.signal,
      });
      upstreamStatus = getRes.status;
      ok = getRes.ok || getRes.status === 200 || getRes.status === 404 || getRes.status === 401;
    }

    clearTimeout(timeoutId);
    const latencyMs = Math.max(1, Date.now() - startTime);

    res.status(200).json({
      reachable: ok,
      status: upstreamStatus,
      statusText: ok ? `Connected (HTTP ${upstreamStatus})` : `Upstream HTTP ${upstreamStatus}`,
      latencyMs,
      targetUrl,
    });
  } catch (err: any) {
    const latencyMs = Math.max(1, Date.now() - startTime);
    res.status(200).json({
      reachable: false,
      status: 504,
      statusText: 'Unreachable / Connection Refused',
      errorDetails: err.name === 'AbortError' ? 'Timed out after 8000ms' : (err.message || 'Connection failed'),
      latencyMs,
      targetUrl,
    });
  }
});

// CRM Proxy Predict Endpoint - Reads CRM_BASE_URL only
crmRouter.post(['/crm/predict', '/predict'], validatePredictBody, async (req: Request, res: Response) => {
  try {
    const result = await scoreSubscriberLive(req.body, getCrmBaseUrl());
    res.status(200).json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message || 'Prediction failed' });
  }
});

// CRM Proxy Telemetry Ingestion Endpoint - Reads CRM_BASE_URL only and returns honest status
crmRouter.post(['/crm/telemetry', '/telemetry/events', '/telemetry'], validateTelemetryBody, async (req: Request, res: Response) => {
  const targetUrl = getCrmBaseUrl();
  const eventId = req.body?.event_id || req.body?.eventId;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    let upstreamResponse: globalThis.Response;
    try {
      upstreamResponse = await fetch(`${targetUrl}/api/telemetry/events`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify(req.body),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
    } catch (fetchErr: any) {
      clearTimeout(timeoutId);
      const isTimeout = fetchErr.name === 'AbortError';
      const errMsg = isTimeout ? 'CRM upstream call timed out after 8000ms' : (fetchErr.message || 'CRM connection failed');
      return res.status(502).json({
        status: 'error',
        message: errMsg,
        event_id: eventId,
      });
    }

    if (!upstreamResponse.ok) {
      const errorText = await upstreamResponse.text().catch(() => '');
      return res.status(502).json({
        status: 'error',
        message: `CRM upstream returned HTTP ${upstreamResponse.status}: ${errorText || upstreamResponse.statusText}`,
        event_id: eventId,
      });
    }

    const data = await upstreamResponse.json().catch(() => null);
    const safeData = data && typeof data === 'object' && !Array.isArray(data)
      ? (data as Record<string, any>)
      : {};

    if (safeData.status === 'error') {
      return res.status(502).json({
        status: 'error',
        message: safeData.message || 'CRM upstream reported an error',
        event_id: eventId,
      });
    }

    return res.status(200).json({
      ...safeData,
      status: 'success',
      message: 'Telemetry event registered',
      event_id: eventId,
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || 'Telemetry proxy failed' });
  }
});

