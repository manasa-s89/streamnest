import { TelemetryEvent, TelemetryEventType } from '../types/user';

const STORAGE_KEY = 'streamnest_telemetry_events_v1';
const CRM_ENDPOINT_KEY = 'streamnest_crm_endpoint_url';

export const DEFAULT_CRM_ENDPOINT = 'https://behaviour-pridection-intervention.vercel.app';

export interface FlushResult {
  attempted: number;
  flushed: number;
  failed: number;
  lastError?: string;
}

class CrmTelemetryService {
  private crmEndpoint: string;
  private listeners: Array<(events: TelemetryEvent[]) => void> = [];
  private inFlightFlush: Promise<FlushResult> | null = null;

  constructor() {
    const saved =
      typeof localStorage !== 'undefined' ? localStorage.getItem(CRM_ENDPOINT_KEY) : null;
    this.crmEndpoint = (saved || DEFAULT_CRM_ENDPOINT).trim().replace(/\/$/, '');
  }

  public getCrmEndpoint(): string {
    return this.crmEndpoint;
  }

  public setCrmEndpoint(url: string) {
    const cleaned = url.trim().replace(/\/$/, '');
    this.crmEndpoint = cleaned || DEFAULT_CRM_ENDPOINT;
    if (cleaned) {
      localStorage.setItem(CRM_ENDPOINT_KEY, this.crmEndpoint);
    } else {
      localStorage.removeItem(CRM_ENDPOINT_KEY);
    }
    this.notify();
  }

  public subscribe(listener: (events: TelemetryEvent[]) => void): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  private notify() {
    const current = this.getStoredEvents();
    this.listeners.forEach(l => l(current));
  }

  public getStoredEvents(): TelemetryEvent[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private saveEvents(events: TelemetryEvent[]) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
      this.notify();
    } catch (e) {
      console.error('Failed to persist telemetry events', e);
    }
  }

  public async recordEvent(
    eventType: TelemetryEventType,
    customerId: string,
    payload: Record<string, any>
  ): Promise<TelemetryEvent> {
    const event: TelemetryEvent = {
      eventId: `EVT-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      eventType,
      customerId,
      timestamp: new Date().toISOString(),
      payload,
      dispatchedToCrm: false,
    };

    // 1. Immediately store in persistent local storage
    const all = this.getStoredEvents();
    all.unshift(event);
    if (all.length > 300) {
      all.length = 300;
    }
    this.saveEvents(all);

    // 2. Dispatch to CRM backend (non-blocking)
    this.dispatchToCrm(event).catch(() => {});

    return event;
  }

  private async dispatchToCrm(event: TelemetryEvent): Promise<boolean> {
    const attemptTime = new Date().toISOString();
    const isCustomEndpoint = Boolean(
      this.crmEndpoint && this.crmEndpoint !== DEFAULT_CRM_ENDPOINT
    );
    const bodyPayload = JSON.stringify({
      event_id: event.eventId,
      event_type: event.eventType,
      customer_id: event.customerId,
      timestamp: event.timestamp,
      payload: event.payload,
    });

    try {
      // 1. For the default endpoint, try server-side proxy route first (same-origin, target URL managed by server)
      if (!isCustomEndpoint) {
        const proxyController = new AbortController();
        const proxyTimeout = setTimeout(() => proxyController.abort(), 10000);
        try {
          const proxyRes = await fetch('/api/crm/telemetry', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Accept': 'application/json',
            },
            body: bodyPayload,
            signal: proxyController.signal,
          });
          clearTimeout(proxyTimeout);

          const contentType = proxyRes.headers.get('content-type') || '';
          const data = contentType.includes('application/json')
            ? await proxyRes.json().catch(() => null)
            : null;

          if (proxyRes.ok) {
            // Reject HTML SPA fallback or explicit error payloads returned with HTTP 200
            if (!contentType.includes('application/json')) {
              this.updateEventStatus(
                event.eventId,
                false,
                'Proxy returned non-JSON response',
                attemptTime
              );
              return false;
            }
            if (data && data.status === 'error') {
              this.updateEventStatus(
                event.eventId,
                false,
                data.message || 'CRM upstream reported an error',
                attemptTime
              );
              return false;
            }
            this.updateEventStatus(event.eventId, true, undefined, attemptTime);
            return true;
          }

          // On 502 or upstream/validation failure, mark as not dispatched and record message
          const errMsg = data?.message || data?.error || `Proxy error: HTTP ${proxyRes.status}`;
          this.updateEventStatus(event.eventId, false, errMsg, attemptTime);
          return false;
        } catch (proxyNetworkErr: any) {
          clearTimeout(proxyTimeout);
          if (proxyNetworkErr?.name === 'AbortError') {
            this.updateEventStatus(
              event.eventId,
              false,
              'Proxy request timed out (10s)',
              attemptTime
            );
            return false;
          }
          // If local proxy is unreachable (e.g. offline dev mode), fall back to direct fetch
          console.warn('Proxy unreachable, trying direct browser connection:', proxyNetworkErr);
        }
      }

      // 2. Direct browser fetch (for custom endpoints or when server proxy is unreachable)
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);

      let response: Response;
      try {
        response = await fetch(`${this.crmEndpoint}/api/telemetry/events`, {
          method: 'POST',
          mode: 'cors',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json',
            'X-Client-Source': 'StreamNest-OTT-Frontend',
          },
          body: bodyPayload,
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timeoutId);
      }

      if (response.ok) {
        const contentType = response.headers.get('content-type') || '';
        const data = contentType.includes('application/json')
          ? await response.json().catch(() => null)
          : null;
        if (data && data.status === 'error') {
          this.updateEventStatus(
            event.eventId,
            false,
            data.message || 'CRM returned an error',
            attemptTime
          );
          return false;
        }
        this.updateEventStatus(event.eventId, true, undefined, attemptTime);
        return true;
      }

      const errData = await response.json().catch(() => null);
      const errorText =
        errData?.message || errData?.detail || `HTTP ${response.status} ${response.statusText}`;
      this.updateEventStatus(event.eventId, false, errorText, attemptTime);
      return false;
    } catch (err: any) {
      let message = 'Connection failed';
      if (err?.name === 'AbortError') {
        message = 'Request timed out (8s)';
      } else if (err?.message) {
        message = err.message;
      }
      this.updateEventStatus(event.eventId, false, message, attemptTime);
      return false;
    }
  }

  private updateEventStatus(
    eventId: string,
    dispatched: boolean,
    error?: string,
    attemptTime?: string
  ) {
    const events = this.getStoredEvents();
    const idx = events.findIndex(e => e.eventId === eventId);
    if (idx !== -1) {
      events[idx].dispatchedToCrm = dispatched;
      events[idx].dispatchError = error;
      events[idx].dispatchAttemptAt = attemptTime;
      this.saveEvents(events);
    }
  }

  public async testConnection(overrideUrl?: string): Promise<{
    reachable: boolean;
    statusText: string;
    latencyMs?: number;
    errorDetails?: string;
  }> {
    const start = performance.now();
    const isCustomUrl = Boolean(overrideUrl && overrideUrl.trim() !== DEFAULT_CRM_ENDPOINT);
    const endpoint = (overrideUrl || this.crmEndpoint).trim().replace(/\/$/, '');

    // If not a custom browser override, try server-side proxy route (/api/crm/ping) first
    if (!isCustomUrl) {
      try {
        const proxyController = new AbortController();
        const proxyTimeout = setTimeout(() => proxyController.abort(), 8000);

        const proxyRes = await fetch('/api/crm/ping', {
          method: 'GET',
          signal: proxyController.signal,
        });
        clearTimeout(proxyTimeout);

        if (proxyRes.ok) {
          const data = await proxyRes.json();
          if (data.reachable) {
            return {
              reachable: true,
              statusText: data.statusText || `Connected (HTTP ${data.status || 200})`,
              latencyMs: data.latencyMs ?? Math.round(performance.now() - start),
            };
          } else if (data.statusText) {
            return {
              reachable: false,
              statusText: data.statusText,
              latencyMs: data.latencyMs ?? Math.round(performance.now() - start),
              errorDetails: data.errorDetails,
            };
          }
        }
      } catch {
        // Fall through to direct browser fetch
      }
    }

    // Direct browser fetch with mode: 'cors' and fallback to mode: 'no-cors' (8000ms timeout)
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);

      try {
        const response = await fetch(`${endpoint}/`, {
          method: 'HEAD',
          mode: 'cors',
          signal: controller.signal,
        });

        clearTimeout(timeoutId);
        const latencyMs = Math.round(performance.now() - start);

        if (response.ok || response.status === 200 || response.status === 405 || response.status === 404 || response.status === 401) {
          return {
            reachable: true,
            statusText: `Connected (HTTP ${response.status})`,
            latencyMs,
          };
        }
      } catch {
        const noCorsRes = await fetch(`${endpoint}/`, {
          method: 'GET',
          mode: 'no-cors',
          signal: controller.signal,
        });

        clearTimeout(timeoutId);
        const latencyMs = Math.round(performance.now() - start);

        return {
          reachable: true,
          statusText: 'Connected (Live Server Reachable)',
          latencyMs,
        };
      }

      clearTimeout(timeoutId);
      const latencyMs = Math.round(performance.now() - start);
      return {
        reachable: true,
        statusText: 'Connected (Live Server Responded)',
        latencyMs,
      };
    } catch (err: any) {
      const latencyMs = Math.round(performance.now() - start);
      return {
        reachable: false,
        statusText: 'Unreachable / Connection Refused',
        latencyMs,
        errorDetails:
          err.name === 'AbortError'
            ? 'Timed out after 8000ms'
            : err.message || 'Network request failed (Check if CRM server is online and CORS is enabled)',
      };
    }
  }

  public async flushPendingDetailed(): Promise<FlushResult> {
    if (this.inFlightFlush) {
      return this.inFlightFlush;
    }

    this.inFlightFlush = (async () => {
      const pending = this.getStoredEvents()
        .filter(e => !e.dispatchedToCrm)
        .reverse(); // Flush oldest-first for chronological ingestion

      let flushed = 0;
      let failed = 0;
      let lastError: string | undefined;

      for (const evt of pending) {
        const ok = await this.dispatchToCrm(evt);
        if (ok) {
          flushed += 1;
        } else {
          failed += 1;
          const updated = this.getStoredEvents().find(e => e.eventId === evt.eventId);
          if (updated?.dispatchError) {
            lastError = updated.dispatchError;
          }
        }
      }

      return {
        attempted: pending.length,
        flushed,
        failed,
        lastError,
      };
    })();

    try {
      return await this.inFlightFlush;
    } finally {
      this.inFlightFlush = null;
    }
  }

  public async retryAllPending(): Promise<number> {
    const result = await this.flushPendingDetailed();
    return result.attempted;
  }

  public async flushPendingEvents(): Promise<number> {
    return this.retryAllPending();
  }

  public getEventsByCustomerId(customerId: string): TelemetryEvent[] {
    return this.getStoredEvents().filter(e => e.customerId === customerId);
  }

  public clearEvents() {
    localStorage.removeItem(STORAGE_KEY);
    this.notify();
  }
}

export const crmTelemetry = new CrmTelemetryService();
