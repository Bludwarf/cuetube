const D = `[0-9a-fA-F]`;
const UUID_PATTERN = `${D}{8}-${D}{4}-${D}{4}-${D}{4}-${D}{12}`;
const UUID_REGEXP = new RegExp(UUID_PATTERN);

type H = `[0-9a-fA-F]`;
export type UUID = `${H}{8}-${H}{4}-${H}{4}-${H}{4}-${H}{12}`;

export function isUUID(uuid: string): uuid is UUID {
    return UUID_REGEXP.test(uuid);
}

/**
 * @example `https://beta.musicbrainz.org/release/a9102496-59fa-39a1-9fbc-bcc1332211e3`
 */
export function getUUID(uuidOrUrl: string): UUID | undefined {
    return UUID_REGEXP.exec(uuidOrUrl)?.[0] as UUID;
}
