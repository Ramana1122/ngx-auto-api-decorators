import { ApiClient } from '../lib/api-client.decorator';
import { Get, Post } from '../lib/method.decorators';
import { Injector } from '@angular/core';
import { Observable } from 'rxjs';

export interface User {
  id: number;
  name: string;
  email: string;
}

@ApiClient('/api/users')
export class UserApi {
  constructor(public injector: Injector) {}

  @Get('/:id', { devLog: true })
  getById(_id: number): Observable<User> {
    throw new Error('decorated method');
  }

  @Get('/', { cacheSeconds: 30 })
  getAll(): Observable<User[]> {
    throw new Error('decorated method');
  }

  // If offline, this will queue the request and return { queued: true }
  @Post('/')
  create(_user: Partial<User>): Observable<User | { queued: true }> {
    throw new Error('decorated method');
  }
}
