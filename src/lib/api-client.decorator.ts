import { Injectable, Injector } from '@angular/core';

/**
 * @ApiClient decorator registers a basePath for the API service.
 * The decorated class must accept `injector: Injector` in its constructor
 * and call `super(injector)` so the generated subclass can access HttpClient.
 *
 * Example:
 * @ApiClient('/api/users')
 * export class UserApi {
 *   constructor(protected injector: Injector) {}
 *   @Get('/:id') getById(id: number): Observable<User>;
 * }
 */
export function ApiClient(basePath: string): ClassDecorator {
  return function (target: any) {
    @Injectable({ providedIn: 'root' })
    class ApiService extends target {
      static __ngx_auto_api_basePath = basePath;
      constructor(protected injector: Injector) {
        super(injector);
      }
    }
    Object.defineProperty(ApiService, 'name', { value: target.name + 'Api' });
    return ApiService as any;
  };
}
