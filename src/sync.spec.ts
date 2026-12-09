import {planSync, SyncState, SyncStateElement, SyncStateElements} from './persistence';

describe('planSync', () => {

    function elementsWith(entries: Record<string, { checksum: string, lastmod: string }>): SyncStateElements<any> {
        const elements = new SyncState().discs;
        for (const id in entries) {
            const entry = entries[id];
            const element = new SyncStateElement<any>(undefined, elements);
            element.checksum = entry.checksum;
            element.lastmod = new Date(entry.lastmod);
            elements.elementsById[id] = element;
        }
        return elements;
    }

    it('nothing to do when checksums are identical', () => {
        const local = elementsWith({a: {checksum: 'x', lastmod: '2026-01-01'}});
        const distant = elementsWith({a: {checksum: 'x', lastmod: '2026-01-02'}});
        expect(planSync(local, distant)).toEqual({toPull: [], toPush: []});
    });

    it('pulls ids only present in distant', () => {
        const local = elementsWith({});
        const distant = elementsWith({a: {checksum: 'x', lastmod: '2026-01-01'}});
        expect(planSync(local, distant)).toEqual({toPull: ['a'], toPush: []});
    });

    it('pushes ids only present in local', () => {
        const local = elementsWith({a: {checksum: 'x', lastmod: '2026-01-01'}});
        const distant = elementsWith({});
        expect(planSync(local, distant)).toEqual({toPull: [], toPush: ['a']});
    });

    it('pulls when distant is more recent, pushes when local is more recent', () => {
        const local = elementsWith({
            a: {checksum: 'old', lastmod: '2026-01-01'},
            b: {checksum: 'old', lastmod: '2026-01-03'},
        });
        const distant = elementsWith({
            a: {checksum: 'new', lastmod: '2026-01-02'},
            b: {checksum: 'new', lastmod: '2026-01-02'},
        });
        expect(planSync(local, distant)).toEqual({toPull: ['a'], toPush: ['b']});
    });

    it('pulls when same lastmod but different checksum (distant wins, like sync())', () => {
        const local = elementsWith({a: {checksum: 'old', lastmod: '2026-01-01'}});
        const distant = elementsWith({a: {checksum: 'new', lastmod: '2026-01-01'}});
        expect(planSync(local, distant)).toEqual({toPull: ['a'], toPush: []});
    });

});

describe('SyncState', () => {

    it('loads old syncState.json without sections (backward compatibility)', () => {
        const syncState = SyncState.load({
            lastmod: '2026-01-01T00:00:00.000Z',
            collections: {lastmod: '2026-01-01T00:00:00.000Z', elementsById: {}},
            discs: {lastmod: '2026-01-01T00:00:00.000Z', elementsById: {}},
        });
        expect(syncState.discs.elementsById).toEqual({});
        expect(syncState.collections.elementsById).toEqual({});
    });

    it('loads and saves sections', () => {
        const syncState = SyncState.load({
            lastmod: '2026-01-01T00:00:00.000Z',
            collections: {lastmod: '2026-01-01T00:00:00.000Z', elementsById: {}},
            discs: {
                lastmod: '2026-01-02T00:00:00.000Z',
                elementsById: {
                    Minecraft: {created: '2026-01-01T00:00:00.000Z', lastmod: '2026-01-02T00:00:00.000Z', checksum: 'abc'},
                },
            },
        });
        expect(syncState.discs.elementsById['Minecraft'].checksum).toBe('abc');
        expect(syncState.discs.elementsById['Minecraft'].lastmod).toEqual(new Date('2026-01-02T00:00:00.000Z'));

        const json = JSON.parse(JSON.stringify(syncState));
        expect(json.discs.elementsById['Minecraft'].checksum).toBe('abc');

        const reloaded = SyncState.load(json);
        expect(reloaded.discs.elementsById['Minecraft'].checksum).toBe('abc');
    });

    it('pushes DiscDto with a checksum', () => {
        const syncState = new SyncState();
        const dto = {id: 'Minecraft', title: 'Minecraft', tracks: []};
        const element = syncState.discs.push(dto);
        expect(element.checksum).toBeTruthy();
        expect(syncState.discs.contains('Minecraft')).toBe(true);
    });

});
