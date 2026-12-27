import { checkForUpdate, rememberRegistration } from './updateCheck';

function registration(fields: Partial<ServiceWorkerRegistration>): ServiceWorkerRegistration {
  return {
    installing: null,
    waiting: null,
    update: () => Promise.resolve(),
    ...fields,
  } as ServiceWorkerRegistration;
}

describe('checkForUpdate', () => {
  afterEach(() => {
    rememberRegistration(undefined);
  });

  it('F-SET-05: is unavailable without a registered service worker', async () => {
    expect(await checkForUpdate()).toBe('unavailable');
  });

  it('F-SET-05: reports an update that is installing or waiting', async () => {
    rememberRegistration(registration({ waiting: {} as ServiceWorker }));
    expect(await checkForUpdate()).toBe('available');
  });

  it('F-SET-05: reports the current version when nothing new was found', async () => {
    rememberRegistration(registration({}));
    expect(await checkForUpdate()).toBe('upToDate');
  });

  it('F-SET-05: reports a failed check, e.g. offline', async () => {
    rememberRegistration(registration({ update: () => Promise.reject(new TypeError('offline')) }));
    expect(await checkForUpdate()).toBe('failed');
  });
});
