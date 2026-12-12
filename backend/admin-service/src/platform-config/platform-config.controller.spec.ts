import { PlatformConfigController } from './platform-config.controller';

describe('PlatformConfigController', () => {
  let platformConfigService: { getAll: jest.Mock; list: jest.Mock; update: jest.Mock };
  let controller: PlatformConfigController;

  beforeEach(() => {
    platformConfigService = {
      getAll: jest.fn().mockResolvedValue({ list_page_size: 5 }),
      list: jest.fn().mockResolvedValue([]),
      update: jest.fn().mockResolvedValue({ key: 'list_page_size', value: '8' }),
    };
    controller = new PlatformConfigController(platformConfigService as never);
  });

  it("transmet le rôle de l'admin à la liste : les sections réservées au super admin en dépendent", async () => {
    await controller.list({ actor_role: 'ADMIN' });
    expect(platformConfigService.list).toHaveBeenCalledWith('ADMIN');
  });

  it("liste sans rôle quand la passerelle n'envoie rien (aucun accès aux sections réservées)", async () => {
    await controller.list(undefined as never);
    expect(platformConfigService.list).toHaveBeenCalledWith(undefined);
  });

  it('transmet la clé, la valeur et le rôle à la mise à jour, qui vérifie les droits', async () => {
    await controller.update({ key: 'list_page_size', value: '8', actor_role: 'SUPER_ADMIN' });
    expect(platformConfigService.update).toHaveBeenCalledWith('list_page_size', '8', 'SUPER_ADMIN');
  });

  it('renvoie la configuration complète lue par les autres services', async () => {
    await expect(controller.getAll()).resolves.toEqual({ list_page_size: 5 });
  });
});
