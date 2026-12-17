const attribution = 'Powered by Coach Compass';
export const MEDIA_ATTRIBUTION = attribution;

const encoder = new TextEncoder();
const xmpUuid = Uint8Array.of(0xbe, 0x7a, 0xcf, 0xcb, 0x97, 0xa9, 0x42, 0xe8, 0x9c, 0x71, 0x99, 0x94, 0x91, 0xe3, 0xaf, 0xac);
const escapeXml = (value: string) => value.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '').replace(/[<>&]/g, char => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[char]!));

export interface MediaExportMetadata {
  title: string;
  team?: string;
  organization?: string | null;
  season?: string | null;
}

export async function embedMediaAttribution(blob: Blob, metadata: MediaExportMetadata): Promise<Blob> {
  const {title, team, organization, season} = metadata;
  const context = [organization, team, season].filter(Boolean).join(' / ');
  const description = context ? attribution + ' · ' + context : attribution;
  const xml = encoder.encode(
    '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">' +
    '<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:photoshop="http://ns.adobe.com/photoshop/1.0/">' +
    '<dc:title><rdf:Alt><rdf:li xml:lang="x-default">' + escapeXml(title.slice(0, 300)) + '</rdf:li></rdf:Alt></dc:title>' +
    '<dc:description><rdf:Alt><rdf:li xml:lang="x-default">' + escapeXml(description.slice(0, 900)) + '</rdf:li></rdf:Alt></dc:description>' +
    '<photoshop:Credit>' + attribution + '</photoshop:Credit></rdf:Description></rdf:RDF></x:xmpmeta>',
  );
  const signature = new Uint8Array(await blob.slice(0, 8).arrayBuffer());
  if (blob.type === 'image/jpeg' && signature[0] === 0xff && signature[1] === 0xd8) {
    const namespace = encoder.encode('http://ns.adobe.com/xap/1.0/\0');
    const header = Uint8Array.of(0xff, 0xe1, 0, 0);
    new DataView(header.buffer).setUint16(2, 2 + namespace.byteLength + xml.byteLength);
    return new Blob([blob.slice(0, 2), header, namespace, xml, blob.slice(2)], {type: blob.type});
  }
  if (blob.type === 'video/mp4' && new TextDecoder().decode(signature.subarray(4)) === 'ftyp') {
    // An XMP UUID box can precede the rest of a fragmented MP4 only if its offsets
    // are rewritten. Appending leaves the recorder's fragment offsets unchanged.
    const header = new Uint8Array(24);
    new DataView(header.buffer).setUint32(0, header.byteLength + xml.byteLength);
    header.set(encoder.encode('uuid'), 4);
    header.set(xmpUuid, 8);
    return new Blob([blob, header, xml], {type: blob.type});
  }
  throw new Error('This browser did not produce a supported media file.');
}
