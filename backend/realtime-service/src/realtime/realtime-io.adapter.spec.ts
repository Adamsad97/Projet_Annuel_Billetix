import { IoAdapter } from '@nestjs/platform-socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import Redis from 'ioredis';
import { RealtimeIoAdapter } from './realtime-io.adapter';

jest.mock('ioredis', () => {
  const RedisMock = jest.fn().mockImplementation(() => ({
    connect: jest.fn().mockResolvedValue(undefined),
    duplicate: jest.fn().mockReturnValue({ connect: jest.fn().mockResolvedValue(undefined) }),
  }));
  return { __esModule: true, default: RedisMock };
});
jest.mock('@socket.io/redis-adapter', () => ({ createAdapter: jest.fn(() => 'adaptateur-redis-partage') }));

const SITE_ORIGINS = ['https://billetix.example'];

describe('RealtimeIoAdapter', () => {
  let socketServer: { adapter: jest.Mock };
  let parentCreateServer: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    socketServer = { adapter: jest.fn() };
    parentCreateServer = jest.spyOn(IoAdapter.prototype, 'createIOServer').mockReturnValue(socketServer as never);
  });

  afterEach(() => parentCreateServer.mockRestore());

  it("n'accepte que les origines du site, avec les cookies (CORS)", () => {
    const realtimeAdapter = new RealtimeIoAdapter({} as never, SITE_ORIGINS);

    realtimeAdapter.createIOServer(3010, { path: '/socket.io' } as never);

    expect(parentCreateServer).toHaveBeenCalledWith(3010, {
      path: '/socket.io',
      cors: { origin: SITE_ORIGINS, credentials: true },
    });
  });

  it('remplace une configuration CORS reçue par celle du site', () => {
    const realtimeAdapter = new RealtimeIoAdapter({} as never, SITE_ORIGINS);

    realtimeAdapter.createIOServer(3010, { cors: { origin: '*' } } as never);

    expect(parentCreateServer).toHaveBeenCalledWith(
      3010,
      expect.objectContaining({
        cors: { origin: SITE_ORIGINS, credentials: true },
      }),
    );
  });

  it('sans REDIS_URL : aucune connexion Redis, diffusion locale à la copie', async () => {
    const realtimeAdapter = new RealtimeIoAdapter({} as never, SITE_ORIGINS);

    await realtimeAdapter.connectToRedis();
    realtimeAdapter.createIOServer(3010);

    expect(Redis).not.toHaveBeenCalled();
    expect(socketServer.adapter).not.toHaveBeenCalled();
  });

  it('avec REDIS_URL : connexions publication / abonnement, puis diffusion partagée entre les copies', async () => {
    const realtimeAdapter = new RealtimeIoAdapter({} as never, SITE_ORIGINS, 'redis://:secret@redis:6379');

    await realtimeAdapter.connectToRedis();
    realtimeAdapter.createIOServer(3010);

    expect(Redis).toHaveBeenCalledWith('redis://:secret@redis:6379', { lazyConnect: true });
    const publisherConnection = (Redis as unknown as jest.Mock).mock.results[0].value;
    expect(publisherConnection.connect).toHaveBeenCalled();
    expect(publisherConnection.duplicate().connect).toHaveBeenCalled();
    expect(createAdapter).toHaveBeenCalledTimes(1);
    expect(socketServer.adapter).toHaveBeenCalledWith('adaptateur-redis-partage');
  });
});
