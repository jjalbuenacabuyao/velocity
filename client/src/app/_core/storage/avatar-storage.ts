import { Service } from '@angular/core';

/** Avatar uploads have not been moved to the new server yet. */
@Service()
export class AvatarStorage {
  async upload(_blob: Blob): Promise<string> {
    throw new Error('File uploads are not available yet');
  }

  async remove(): Promise<void> {
    return;
  }
}
