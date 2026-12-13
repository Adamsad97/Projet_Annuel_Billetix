import { PATTERN_METADATA } from '@nestjs/microservices/constants';
import { AuditLogController } from '../audit-log/audit-log.controller';
import { PlatformConfigController } from '../platform-config/platform-config.controller';

/** Nom du message RPC traité par une méthode de contrôleur. */
function messagePatternOf(controllerClass: { prototype: object }, methodName: string): string | undefined {
  const handler = (controllerClass.prototype as Record<string, unknown>)[methodName] as object;
  const patterns = Reflect.getMetadata(PATTERN_METADATA, handler) as string[] | undefined;
  return patterns?.[0];
}

/**
 * Contrat avec la passerelle et les autres services : ces noms de messages sont envoyés tels quels
 * (admin.log_action par une quinzaine d'appels). Renommer l'un d'eux casserait l'admin sans erreur de compilation.
 */
describe('Noms des messages traités par admin-service', () => {
  it.each([
    [AuditLogController, 'log', 'admin.log_action'],
    [AuditLogController, 'getLogs', 'admin.get_logs'],
    [AuditLogController, 'getStats', 'admin.get_stats'],
    [PlatformConfigController, 'getAll', 'admin.get_platform_config'],
    [PlatformConfigController, 'list', 'admin.list_platform_settings'],
    [PlatformConfigController, 'update', 'admin.update_platform_setting'],
  ])('%p.%s traite « %s »', (controllerClass, methodName, expectedPattern) => {
    expect(messagePatternOf(controllerClass, methodName)).toBe(expectedPattern);
  });
});
