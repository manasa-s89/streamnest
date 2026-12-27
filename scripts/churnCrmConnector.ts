/**
 * StreamNest -> ChurnIQ CRM Connector Script & API Helper
 *
 * Connects StreamNest OTT streaming watch events, subscriber plans, and inactivity metrics
 * directly to the Churn CRM dashboard at https://behaviour-pridection-intervention.vercel.app/
 * and generates the exact matching CSV for the "Batch CSV Scoring" tab.
 *
 * CSV Columns expected by ChurnIQ:
 *   customer_id, tenure, plan, monthly_price, watch_hours_last_30_days, inactivity_days, support_tickets, payment_declines
 *
 * Usage:
 *   npx tsx scripts/churnCrmConnector.ts --csv     # Generate churn_subscribers_batch.csv
 *   npx tsx scripts/churnCrmConnector.ts --sync    # Live score subscribers against ML API
 *   npx tsx scripts/churnCrmConnector.ts --all     # Both generate CSV and score live
 */

import path from 'path';
import type {
  SubscriberMetrics,
  ChurnPredictionResult,
} from '../server/crm.ts';
import {
  DEFAULT_CRM_BASE_URL,
  getCrmBaseUrl,
  PLAN_PRICING,
  STREAMNEST_SUBSCRIBERS,
  generateChurnCsvString,
  writeChurnCsvFile,
  scoreSubscriberLive,
} from '../server/crm.ts';

export const CHURN_CRM_BASE_URL = DEFAULT_CRM_BASE_URL;

export type {
  SubscriberMetrics,
  ChurnPredictionResult,
};

export {
  PLAN_PRICING,
  STREAMNEST_SUBSCRIBERS,
  generateChurnCsvString,
  writeChurnCsvFile,
  scoreSubscriberLive,
};

/**
 * Log a retention intervention play directly to the Churn CRM Interventions Hub
 */
export async function logInterventionLive(
  customerId: string,
  actionType: string,
  details: string,
  channel: 'in_app' | 'email' | 'phone' | 'sms' = 'in_app',
  baseUrl: string = getCrmBaseUrl()
) {
  const payload = {
    customer_id: customerId,
    action_type: actionType,
    details,
    channel,
    status: 'Sent',
    notes: 'Triggered from StreamNest automated telemetry connector',
  };

  const response = await fetch(`${baseUrl.replace(/\/$/, '')}/interventions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to log intervention HTTP ${response.status}: ${errorText}`);
  }

  return response.json();
}

/**
 * Score all subscribers in batch against the live ChurnIQ ML API
 */
export async function syncAllSubscribersLive(
  subscribers: SubscriberMetrics[] = STREAMNEST_SUBSCRIBERS,
  autoIntervene: boolean = true
): Promise<Array<{ subscriber: SubscriberMetrics; result: ChurnPredictionResult }>> {
  const outcomes: Array<{ subscriber: SubscriberMetrics; result: ChurnPredictionResult }> = [];
  const activeBaseUrl = getCrmBaseUrl();

  console.log(`\n🔗 Connecting to Churn CRM: ${activeBaseUrl}`);
  console.log(`📊 Processing ${subscribers.length} StreamNest subscribers through ML inference pipeline...\n`);

  for (const sub of subscribers) {
    try {
      const result = await scoreSubscriberLive(sub, activeBaseUrl);
      outcomes.push({ subscriber: sub, result });

      const tierBadge =
        result.risk_tier === 'Critical'
          ? '🔴 CRITICAL'
          : result.risk_tier === 'High'
          ? '🟠 HIGH'
          : result.risk_tier === 'Moderate'
          ? '🔵 MODERATE'
          : '🟢 LOW';

      console.log(
        `[${sub.customer_id}] ${(sub.name || 'Member').padEnd(16)} | Plan: ${sub.plan.padEnd(8)} | Watch: ${sub.watch_hours_last_30_days.toFixed(1)}h | Inactive: ${sub.inactivity_days}d -> ${tierBadge} (${result.churn_probability_pct}) [${result.source}]`
      );

      // Auto-trigger retention playbook for Critical accounts
      if (autoIntervene && (result.risk_tier === 'Critical' || result.risk_tier === 'High')) {
        try {
          const action = result.risk_tier === 'Critical' ? 'pause_subscription_offer' : 'personalized_content_discovery';
          const msg =
            result.risk_tier === 'Critical'
              ? `High churn risk detected (${result.churn_probability_pct}). 1-month pause retention offer activated.`
              : `Viewing inactivity detected (${sub.inactivity_days} days). Tailored watchlist notification queued.`;

          await logInterventionLive(sub.customer_id, action, msg, 'in_app', activeBaseUrl);
          console.log(`   ✨ Auto-Intervention logged: ${action}`);
        } catch (intErr: any) {
          console.warn(`   ⚠️ (Intervention note: ${intErr.message})`);
        }
      }
    } catch (err: any) {
      console.error(`❌ Error scoring subscriber ${sub.customer_id}:`, err.message);
    }

    // Gentle pacing between calls to respect network and free-tier serverless functions
    await new Promise(resolve => setTimeout(resolve, 350));
  }

  return outcomes;
}

// CLI Execution entrypoint
async function runCli() {
  const args = process.argv.slice(2);
  const doCsv = args.includes('--csv') || args.includes('--all') || args.length === 0;
  const doSync = args.includes('--sync') || args.includes('--all');

  console.log('================================================================');
  console.log('       StreamNest OTT -> ChurnIQ Analytics Connector            ');
  console.log('================================================================');

  if (doCsv) {
    const csvPath = path.resolve(process.cwd(), 'churn_subscribers_batch.csv');
    writeChurnCsvFile(csvPath);
    console.log(`\n✅ Generated Batch CSV file successfully!`);
    console.log(`📁 File location: ${csvPath}`);
    console.log(`📋 Rows generated: ${STREAMNEST_SUBSCRIBERS.length} subscribers`);
    console.log(`🏷️  Columns: customer_id, tenure, plan, monthly_price, watch_hours_last_30_days, inactivity_days, support_tickets, payment_declines`);
    console.log(`💡 You can now upload this directly into the "Batch CSV Scoring" tab at:`);
    console.log(`   ${getCrmBaseUrl()}#batch\n`);
  }

  if (doSync) {
    const results = await syncAllSubscribersLive();
    const criticals = results.filter(r => r.result.risk_tier === 'Critical').length;
    const highs = results.filter(r => r.result.risk_tier === 'High').length;
    const moderates = results.filter(r => r.result.risk_tier === 'Moderate').length;
    const lows = results.filter(r => r.result.risk_tier === 'Low').length;

    console.log('\n----------------- Ingest Summary -----------------');
    console.log(`Total Evaluated : ${results.length}`);
    console.log(`🔴 Critical Risk : ${criticals}`);
    console.log(`🟠 High Risk     : ${highs}`);
    console.log(`🔵 Moderate Risk : ${moderates}`);
    console.log(`🟢 Low Risk      : ${lows}`);
    console.log('--------------------------------------------------\n');
  }

  if (!doSync && !args.includes('--all')) {
    console.log('Tip: Run with --sync to score live against the ML model:');
    console.log('  npx tsx scripts/churnCrmConnector.ts --sync');
  }
}

// Run if directly executed
if (process.argv[1]?.includes('churnCrmConnector')) {
  runCli().catch(err => {
    console.error('Connector failed:', err);
    process.exit(1);
  });
}
