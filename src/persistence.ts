import * as _ from 'underscore';
import {md5} from './md5';
import {cloneWithout} from './json-utils';
import {DiscDto} from './app/disc/disc';
import {CollectionDto} from './app/collection/collection.service';
import {PlaylistDto} from './app/playlist/playlist-mapper';

// TODO ce serait mieux d'afficher des notifs quand une action longue est terminée, comme supprimer ou ajouter un disque ou une collection
export abstract class Persistence {

    private syncState: SyncState;

    public async getSyncState(): Promise<SyncState> {
        if (!this.syncState) {
            // Chargement de l'état de synchro si pas encore fait
            try {
                console.log(`Chargement de l'état de la synchro...`);
                const loadedSyncState = await this.loadSyncState();
                console.log(`État de la synchro chargé`, loadedSyncState);
                this.syncState = loadedSyncState;
            } catch (e) {
                console.warn(`Impossible de charger l'état de la synchro : on part d'un état vide...`, e);
                this.syncState = new SyncState();
            }
        }
        return this.syncState;
    }

    public abstract saveSyncState(syncState: SyncState): Promise<void>;

    constructor() {
    }

    /**
     * Titre de cette persistance dans les logs
     * @return {string}
     */
    abstract get title(): string;

    /**
     * @return {Promise<boolean>} true si init OK, false sinon
     */
    public async init(): Promise<boolean> {
        return true;
    }

    abstract get connectedToGoogleDrive(): boolean;

    async getCollections(): Promise<CollectionDto[]> {
        console.error(`Pas encore implémenté`);
        return [];
    }

    async postCollections(collections: CollectionDto[]): Promise<void> {
        throw new Error(`non implémenté`);
    }

    async getDiscs(): Promise<Record<string, DiscDto>> {
        console.error(`Pas encore implémenté`);
        return {};
    }

    async postDiscs(jsonDiscs: Record<string, DiscDto>): Promise<void> {
        throw new Error(`non implémenté`);
    }

    /**
     * Met à jour l'état de synchro avec les DTOs sauvegardés, puis sauvegarde le syncState
     */
    protected async updateSyncState(
        discs?: Record<string, DiscDto>,
        collections?: CollectionDto[],
        playlists?: PlaylistDto[],
    ): Promise<void> {
        const syncState = await this.getSyncState();
        if (discs) {
            for (const discId in discs) {
                syncState.discs.push(discs[discId]);
            }
        }
        if (collections) {
            for (const collection of collections) {
                syncState.collections.push(collection);
            }
        }
        if (playlists) {
            for (const playlist of playlists) {
                syncState.playlists.push(playlist);
            }
        }
        await this.saveSyncState(syncState);
    }

    protected abstract loadSyncState(): Promise<SyncState>;

    abstract getPlaylists(): Promise<PlaylistDto[]>;

    abstract postPlaylists(playlists: PlaylistDto[]);
}

export class SyncState {

    readonly discs: SyncStateDiscs = new SyncStateDiscs(this);
    readonly collections: SyncStateCollections = new SyncStateCollections(this);
    readonly playlists: SyncStatePlaylists = new SyncStatePlaylists(this);

    /** date de la dernière modif d'un élément */
    public lastmod: Date;

    /**
     * @param json objet ou chaîne JSON
     * @return {SyncState}
     */
    public static load(json: any): SyncState {
        if (typeof json === 'string') {
            json = JSON.parse(json);
        }
        const syncState = new SyncState();
        syncState.lastmod = new Date(json.lastmod);
        syncState.collections.load(json.collections);
        syncState.discs.load(json.discs);
        return syncState;
    }
}

export abstract class SyncStateElements<T> {

    // On utilise plus de Map car elle se converti très mal en JSON
    // cf commentaires : http://2ality.com/2015/08/es6-map-json.html
    readonly elementsById: { [key: string]: SyncStateElement<T> } = {};

    /** date de la dernière modif d'un élément */
    public lastmod: Date = new Date();

    protected constructor(public parent: SyncState) {
    }

    /**
     * Ajoute un élément ou le met à jour uniquement s'il a été modifié
     * @return l'élément synchronisé avec des infos sur sa synchronisation
     */
    push(element: T): SyncStateElement<T> {
        const id = this.getId(element);
        let ssElement: SyncStateElement<T>;
        if (!(id in this.elementsById)) {
            ssElement = new SyncStateElement<T>(element, this);
            this.elementsById[id] = ssElement;
            return ssElement;
        } else {
            ssElement = this.elementsById[id];
            if (ssElement.hasChanged(element)) {
                ssElement.update(element);
            }
            return ssElement;
        }
    }

    removeById(id: string) {
        delete this.elementsById[id];
    }

    /**
     * @param {T} element
     * @return {string} l'id dans la map qui stocke l'état de chaque élément
     */
    abstract getId(element: T): string;

    contains(id: string): boolean {
        return Boolean(this.elementsById[id]);
    }

    abstract getChecksum(element: T): string;

    // noinspection JSUnusedGlobalSymbols : utilisée lorsqu'on appelle SyncState.stringify
    toJSON(): any {
        return cloneWithout(this, ['parent']);
    }

    // TODO méthodes save et load dans la persistence qui utilise un SyncState
    load(json: any) {
        this.lastmod = new Date(json.lastmod);
        _.each(json.elementsById, (elementJSON, key) => {
            const element = new SyncStateElement<T>(undefined, this);
            element.load(elementJSON);
            this.elementsById[key] = element;
        });
    }
}

export class SyncStateElement<T> {

    public /* readonly */ created = new Date();
    public lastmod = new Date();
    public checksum: string;

    constructor(syncedElement: T, public parent: SyncStateElements<T>) {
        if (syncedElement) {
            this.checksum = this.parent.getChecksum(syncedElement);
        }
    }

    hasChanged(syncedElement: T): any {
        return this.checksum !== this.parent.getChecksum(syncedElement);
    }

    update(syncedElement: T): this {
        this.checksum = this.parent.getChecksum(syncedElement);
        this.lastmod = new Date();
        this.parent.lastmod = this.lastmod;
        this.parent.parent.lastmod = this.lastmod;
        return this;
    }

    // noinspection JSUnusedGlobalSymbols : utilisée lorsqu'on appelle SyncStateDiscs.stringify
    toJSON(): any {
        return cloneWithout(this, ['parent']);
    }

    load(json: any) {
        _.extend(this, json);
        this.created = new Date(this.created);
        this.lastmod = new Date(this.lastmod);
    }
}

export class SyncStateDiscs extends SyncStateElements<DiscDto> {

    constructor(public parent: SyncState) {
        super(parent);
    }

    getId(discDto: DiscDto): string {
        return discDto.id;
    }

    getChecksum(discDto: DiscDto): string {
        return md5(canonicalJson(discDto));
    }
}

export class SyncStateCollections extends SyncStateElements<CollectionDto> {

    constructor(public parent: SyncState) {
        super(parent);
    }

    getId(collectionDto: CollectionDto): string {
        return collectionDto.name;
    }

    getChecksum(collectionDto: CollectionDto): string {
        return md5(canonicalJson(collectionDto));
    }
}

export class SyncStatePlaylists extends SyncStateElements<PlaylistDto> {

    constructor(public parent: SyncState) {
        super(parent);
    }

    getId(playlistDto: PlaylistDto): string {
        return playlistDto.name;
    }

    getChecksum(playlistDto: PlaylistDto): string {
        return md5(canonicalJson(playlistDto));
    }
}

export interface SyncPlan {
    /** ids à tirer depuis le distant (présents uniquement côté distant, ou modifiés plus récemment côté distant) */
    toPull: string[];
    /** ids à pousser vers le distant (présents uniquement côté local, ou modifiés plus récemment côté local) */
    toPush: string[];
}

/**
 * Calcule quoi tirer du distant et quoi pousser vers le distant, en comparant deux états de synchro.
 * - id uniquement dans le distant → à tirer ; uniquement dans le local → à pousser
 * - id des deux côtés avec checksum différent → le lastmod le plus récent gagne (égalité → le distant)
 * - checksum identique → rien à faire
 */
export function planSync<T>(localElements: SyncStateElements<T>, distantElements: SyncStateElements<T>): SyncPlan {
    const plan: SyncPlan = {toPull: [], toPush: []};
    const localById = localElements.elementsById;
    const distantById = distantElements.elementsById;
    for (const id in distantById) {
        const distantElement = distantById[id];
        const localElement = localById[id];
        if (!localElement) {
            plan.toPull.push(id);
        } else if (localElement.checksum !== distantElement.checksum) {
            if (localElement.lastmod > distantElement.lastmod) {
                plan.toPush.push(id);
            } else {
                plan.toPull.push(id); // distant plus récent, ou même lastmod : on prend le distant
            }
        }
    }
    for (const id in localById) {
        if (!distantById[id]) {
            plan.toPush.push(id);
        }
    }
    return plan;
}

/**
 * Synchronise les données (disques et collections) entre une persistence locale et une distante.
 * Un seul appel lent vers la distante : son syncState (syncState.json côté Google Drive).
 * Les fichiers globaux distants (Disques.json, Collections.json) ne sont téléchargés que s'ils ont été modifiés.
 */
export async function sync(local: Persistence, distant: Persistence): Promise<void> {
    console.group('Synchro entre local et distant...');
    const localSyncState = await local.getSyncState();
    const distantSyncState = await distant.getSyncState(); // seul appel lent vers le distant
    await syncDiscs(local, distant, localSyncState, distantSyncState);
    await syncCollections(local, distant, localSyncState, distantSyncState);
    // await syncPlaylists(local, distant, localSyncState, distantSyncState); // TODO ne semble pas marcher
    console.log('Synchro terminée');
    console.groupEnd();
}

/** Supprime du syncState les entrées dont l'id ne correspond plus à aucune donnée (fantômes d'anciens formats) */
async function purgeSyncStateIds(p: Persistence, elements: SyncStateElements<any>, validIds: Set<string>): Promise<void> {
    const syncState = await p.getSyncState();
    let changed = false;
    for (const id of Object.keys(elements.elementsById)) {
        if (!validIds.has(id)) {
            console.log(`Purge de l'entrée fantôme "${id}" du syncState`);
            elements.removeById(id);
            changed = true;
        }
    }
    if (changed) {
        await p.saveSyncState(syncState);
    }
}

async function syncDiscs(local: Persistence, distant: Persistence, localSyncState: SyncState, distantSyncState: SyncState): Promise<void> {
    const localDiscs = (await local.getDiscs()) ?? {};
    // Purge les entrées fantômes du syncState (ex: anciens ids d'avant une refacto) qui ne correspondent plus à aucune donnée
    await purgeSyncStateIds(local, localSyncState.discs, new Set([...Object.keys(localDiscs),
        ...Object.keys(distantSyncState.discs.elementsById)]));

    const plan = planSync(localSyncState.discs, distantSyncState.discs);
    if (!plan.toPull.length && !plan.toPush.length) {
        console.log(`Disques à jour des deux côtés : Disques.json non téléchargé`);
        return;
    }
    console.log(`Disques à synchroniser : ${plan.toPull.length} à tirer, ${plan.toPush.length} à pousser`, plan);

    // Le fichier global distant n'est téléchargé que si des disques sont à tirer
    const distantDiscs = plan.toPull.length ? ((await distant.getDiscs()) ?? {}) : {};
    const merged: Record<string, DiscDto> = {...distantDiscs, ...localDiscs};
    for (const id of plan.toPull) {
        if (distantDiscs[id]) {
            merged[id] = distantDiscs[id];
        }
    }
    for (const id of plan.toPush) {
        if (localDiscs[id]) {
            merged[id] = localDiscs[id];
        }
    }
    // On écrit le résultat des deux côtés (chaque post* met à jour le syncState de son côté)
    await local.postDiscs(merged);
    await distant.postDiscs(merged);
}

async function syncCollections(local: Persistence, distant: Persistence, localSyncState: SyncState, distantSyncState: SyncState)
    : Promise<void> {
    const localCollections = (await local.getCollections()) ?? [];
    // Purge les entrées fantômes du syncState (ex: anciens ids d'avant une refacto) qui ne correspondent plus à aucune donnée
    await purgeSyncStateIds(local, localSyncState.collections, new Set(
        [...localCollections.map(c => c.name), ...Object.keys(distantSyncState.collections.elementsById)]));

    const plan = planSync(localSyncState.collections, distantSyncState.collections);
    if (!plan.toPull.length && !plan.toPush.length) {
        console.log(`Collections à jour des deux côtés : Collections.json non téléchargé`);
        return;
    }
    console.log(`Collections à synchroniser : ${plan.toPull.length} à tirer, ${plan.toPush.length} à pousser`, plan);

    // Le fichier global distant n'est téléchargé que si des collections sont à tirer
    const distantCollections = plan.toPull.length ? ((await distant.getCollections()) ?? []) : [];
    const mergedByName = new Map<string, CollectionDto>();
    for (const dto of distantCollections) {
        mergedByName.set(dto.name, dto);
    }
    for (const dto of localCollections) {
        mergedByName.set(dto.name, dto);
    }
    for (const name of plan.toPull) {
        const dto = distantCollections.find(c => c.name === name);
        if (dto) {
            mergedByName.set(name, dto);
        }
    }
    for (const name of plan.toPush) {
        const dto = localCollections.find(c => c.name === name);
        if (dto) {
            mergedByName.set(name, dto);
        }
    }
    const merged = [...mergedByName.values()];
    // On écrit le résultat des deux côtés (chaque post* met à jour le syncState de son côté)
    await local.postCollections(merged);
    await distant.postCollections(merged);
}

async function syncPlaylists(local: Persistence, distant: Persistence, localSyncState: SyncState, distantSyncState: SyncState)
    : Promise<void> {
    const localPlaylists = (await local.getPlaylists()) ?? [];

    const plan = planSync(localSyncState.playlists, distantSyncState.playlists);
    if (!plan.toPull.length && !plan.toPush.length) {
        console.log(`Playlists à jour des deux côtés : Playlists.json non téléchargé`);
        return;
    }
    console.log(`Playlists à synchroniser : ${plan.toPull.length} à tirer, ${plan.toPush.length} à pousser`, plan);

    // Le fichier global distant n'est téléchargé que si des playlists sont à tirer
    const distantPlaylists = plan.toPull.length ? ((await distant.getPlaylists()) ?? []) : [];
    const mergedByName = new Map<string, PlaylistDto>();
    for (const dto of distantPlaylists) {
        mergedByName.set(dto.name, dto);
    }
    for (const dto of localPlaylists) {
        mergedByName.set(dto.name, dto);
    }
    for (const name of plan.toPull) {
        const dto = distantPlaylists.find(c => c.name === name);
        if (dto) {
            mergedByName.set(name, dto);
        }
    }
    for (const name of plan.toPush) {
        const dto = localPlaylists.find(c => c.name === name);
        if (dto) {
            mergedByName.set(name, dto);
        }
    }
    const merged = [...mergedByName.values()];
    // On écrit le résultat des deux côtés (chaque post* met à jour le syncState de son côté)
    await local.postPlaylists(merged);
    await distant.postPlaylists(merged);
}

/** JSON canonique (clés triées récursivement) pour des checksums stables quel que soit l'ordre des clés */
export function canonicalJson(value: any): string {
    if (Array.isArray(value)) {
        return '[' + value.map(canonicalJson).join(',') + ']';
    }
    if (value && typeof value === 'object') {
        const keys = Object.keys(value).sort();
        return '{' + keys.map(k => JSON.stringify(k) + ':' + canonicalJson(value[k])).join(',') + '}';
    }
    return JSON.stringify(value);
}

export class NotFoundError extends Error {
}
