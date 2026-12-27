import {CueDisc} from './cue-disc';

export class Collection {
    public discIds: string[] = [];

    constructor(public name: string) {

    }

    /**
     * Ajoute le ou les disques à cette collection
     * @param {CueDisc} discsOrIds disc ou ids
     */
    push(...discsOrIds: (CueDisc | string)[]) {
        return discsOrIds.filter(discsOrId => !!discsOrId).map(discsOrId => {
            if (discsOrId instanceof CueDisc) {
                return this.pushDiscs(discsOrId)[0];
            } else {
                return this.pushDiscIds(discsOrId)[0];
            }
        });
    }

    /**
     * Ajoute le ou les disques à cette collection
     * @param {CueDisc} discs
     * @return ids des disques ajoutés
     */
    pushDiscs(...discs: CueDisc[]): string[] {
        return discs.map(disc => {
            this.discIds.push(disc.id);
            return disc.id;
        });
    }

    /**
     * Ajoute le ou les disques à cette collection
     * @param {string[]} discIds
     * @return ids ajoutés
     */
    pushDiscIds(...discIds: string[]): string[] {
        return discIds.map(discId => {
            this.discIds.push(discId);
            return discId;
        });
    }

    /**
     * Remplace cette collection par une nouvelle
     * @param {Collection} collection nouvelle collection
     */
    replaceWith(collection: Collection) {
        this.discIds = collection.discIds;
    }

    clone() {
        const clone = new Collection(this.name);
        clone.discIds = this.discIds;
        return clone;
    }
}

export default Collection;
