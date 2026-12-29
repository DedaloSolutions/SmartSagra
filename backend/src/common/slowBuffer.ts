// Node 25 ha rimosso SlowBuffer, ma buffer-equal-constant-time (dipendenza di jsonwebtoken) lo usa ancora.
// Questo file deve essere importato prima di jsonwebtoken
import buffer from 'buffer';

const bufferModule = buffer as unknown as { SlowBuffer?: typeof Buffer };

if(bufferModule.SlowBuffer == undefined)
    bufferModule.SlowBuffer = Buffer;
