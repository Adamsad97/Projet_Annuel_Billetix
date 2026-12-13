import { RpcException } from '@nestjs/microservices';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { rpcValidationPipe } from './rpc-validation';

class ReasonPayload {
  @IsString()
  @MaxLength(10)
  reason: string;
}

class DeclaredMessagePayload {
  @IsString()
  @IsNotEmpty({ message: 'Le motif est obligatoire.' })
  @MaxLength(10)
  reason: string;
}

async function validationMessages(metatype: new () => object, payload: unknown): Promise<string[]> {
  try {
    await rpcValidationPipe().transform(payload, { type: 'body', metatype });
  } catch (error) {
    if (error instanceof RpcException) return (error.getError() as { message: string[] }).message;
    throw error;
  }
  return [];
}

describe('Messages de validation des messages internes', () => {
  it('signale un champ absent comme obligatoire, et non « trop long » ou « doit être un texte »', async () => {
    await expect(validationMessages(ReasonPayload, {})).resolves.toEqual(['Le champ « reason » est obligatoire.']);
  });

  it('garde le message en français déclaré par le DTO pour un champ absent', async () => {
    await expect(validationMessages(DeclaredMessagePayload, { reason: null })).resolves.toEqual([
      'Le motif est obligatoire.',
    ]);
  });

  it('signale toujours un texte réellement trop long', async () => {
    await expect(validationMessages(ReasonPayload, { reason: 'beaucoup trop long' })).resolves.toEqual([
      'Le champ « reason » est trop long.',
    ]);
  });
});
