import 'reflect-metadata';
import { HttpClient } from '@angular/common/http';
import { Injector } from '@angular/core';
import { RequestOptions } from './options';
import { getFromCache, setCache } from './cache';
import { Observable, of, fromEvent } from 'rxjs';
import { tap } from 'rxjs/operators';

// Simple offline queue stored in localStorage for mutating requests
const OFFLINE_QUEUE_KEY = 'ngx_auto_api_offline_queue';

type OfflineReq = { method: string; url: string; body?: any; timestamp: number };

function pushToOfflineQueue(req: OfflineReq) {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    const arr: OfflineReq[] = raw ? JSON.parse(raw) : [];
    arr.push(req);
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(arr));
  } catch (e) {
    console.warn('[ngx-auto-api] could not push to offline queue', e);
  }
}

function retryOfflineQueue(http: HttpClient) {
  try {
    const raw = localStorage.getItem(OFFLINE_QUEUE_KEY);
    const arr: OfflineReq[] = raw ? JSON.parse(raw) : [];
    if (!arr.length) return;
    // try to send sequentially (fire-and-forget)
    arr.forEach((r) => {
      http.request(r.method, r.url, { body: r.body }).subscribe({
        next: () => {},
        error: () => {},
      });
    });
    localStorage.removeItem(OFFLINE_QUEUE_KEY);
  } catch (e) {
    console.warn('[ngx-auto-api] could not retry offline queue', e);
  }
}

// retry when we come online
fromEvent(window, 'online').subscribe(() => {
  console.debug('[ngx-auto-api] browser online - offline queue will be retried on next request');
});

function createRequestDecorator(method: string) {
  return function (path: string, options?: RequestOptions) {
    return function (target: any, propertyKey: string, descriptor: PropertyDescriptor) {
      // IMPORTANT: explicitly type `this` as any to avoid TypeScript inferring incorrect `this` type
      descriptor.value = function (this: any, ...args: any[]): Observable<any> {
        const injector: Injector =
          this.injector || (this as any)._injector || (this as any).injector;
        if (!injector)
          throw new Error(
            'Service must accept Injector in constructor: constructor(injector: Injector) { super(injector); }'
          );
        const http = injector.get(HttpClient);
        const basePath = (this.constructor as any).__ngx_auto_api_basePath || '';

        let finalPath = path;
        const argsCopy = [...args];
        finalPath = finalPath.replace(/:([a-zA-Z0-9_]+)/g, () =>
          encodeURIComponent(String(argsCopy.shift()))
        );

        const url = `${basePath.replace(/\/$/, '')}/${finalPath.replace(/^\//, '')}`;
        const body = method === 'GET' || method === 'DELETE' ? undefined : args[args.length - 1];

        if (options?.devLog) console.debug(`[ngx-auto-api] ${method} ${url}`, { args, body });

        // simple cache key
        const cacheKey =
          method === 'GET' && options?.cacheSeconds ? `${url}::${JSON.stringify(args)}` : null;
        if (cacheKey) {
          const cached = getFromCache(cacheKey);
          if (cached) {
            if (options?.devLog) console.debug('[ngx-auto-api] cache hit', cacheKey);
            return of(cached);
          }
        }

        // If offline and mutating request, queue it
        const isOffline = typeof window !== 'undefined' && !navigator.onLine;
        if (isOffline && (method === 'POST' || method === 'PUT' || method === 'DELETE')) {
          pushToOfflineQueue({ method, url, body, timestamp: Date.now() });
          // return an Observable that emits the queued marker
          return of({ queued: true });
        }

        let req: Observable<any>;
        switch (method) {
          case 'GET':
            req = http.get(url);
            break;
          case 'POST':
            req = http.post(url, body);
            break;
          case 'PUT':
            req = http.put(url, body);
            break;
          case 'DELETE':
            req = http.delete(url);
            break;
          default:
            throw new Error('Unsupported method ' + method);
        }

        if (cacheKey && options?.cacheSeconds) {
          req = req.pipe(tap((res: any) => setCache(cacheKey, res, options!.cacheSeconds)));
        }

        // attempt retry of offline queue once we have http instance and are online
        if (typeof navigator !== 'undefined' && navigator.onLine) {
          try {
            retryOfflineQueue(http);
          } catch (e) {
            /* ignore */
          }
        }

        return req;
      };
      return descriptor;
    };
  };
}

export const Get = (path: string, options?: RequestOptions) =>
  createRequestDecorator('GET')(path, options);
export const Post = (path: string, options?: RequestOptions) =>
  createRequestDecorator('POST')(path, options);
export const Put = (path: string, options?: RequestOptions) =>
  createRequestDecorator('PUT')(path, options);
export const Delete = (path: string, options?: RequestOptions) =>
  createRequestDecorator('DELETE')(path, options);
