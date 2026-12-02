import {ActivatedRouteSnapshot, ResolveFn} from '@angular/router';
import {inject, Signal} from '@angular/core';
import {PersistenceService} from '../persistence/persistence.service';
import {getRouteOrQueryParam, injectActivatedRouteData} from '../../utils/angular-utils';
import {Disc} from '../../disc';
import {Persistence} from '../../persistence';
import Track = Disc.Track;

async function getABTrack(ab: 'a' | 'b', persistence: Persistence, route: ActivatedRouteSnapshot) {
    const discId = getRouteOrQueryParam(`${ab}d`, route);
    const disc = await persistence.getDisc(discId);
    const trackNumber = Number(getRouteOrQueryParam(`${ab}t`, route));
    return disc.getTrackByNumber(trackNumber);
}

type ABTracks = [Track, Track];
export const abTracksResolver: ResolveFn<ABTracks> = async (
    route: ActivatedRouteSnapshot,
) => {
    const persistenceService = inject(PersistenceService);
    const persistence = persistenceService.getCurrentPersistence();

    return [
        await getABTrack('a', persistence, route),
        await getABTrack('b', persistence, route),
    ];
};

export const AB_TRACKS = 'abTracks';

// Alternative sans injection de provider à injectCollection()
export function injectABTracks(): Signal<ABTracks> {
    return injectActivatedRouteData(AB_TRACKS);
}
