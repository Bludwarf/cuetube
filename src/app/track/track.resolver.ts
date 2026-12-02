import {ActivatedRouteSnapshot, ResolveFn} from '@angular/router';
import {getRouteOrQueryParam, injectActivatedRouteData} from '../../utils/angular-utils';
import {inject, Signal} from '@angular/core';
import {PersistenceService} from '../persistence/persistence.service';
import {Disc} from '../../disc';
import Track = Disc.Track;

export const trackResolver: ResolveFn<Track> = async (
    route: ActivatedRouteSnapshot,
) => {
    const discId = getRouteOrQueryParam('discId', route);
    const persistenceService = inject(PersistenceService);
    const persistence = persistenceService.getCurrentPersistence();
    const disc = await persistence.getDisc(discId);

    const trackNumber = Number(getRouteOrQueryParam('trackNumber', route));
    return disc.getTrackByNumber(trackNumber);
};
export const TRACK = 'track';

// Alternative sans injection de provider à injectCollection()
export function injectTrack(): Signal<Track> {
    return injectActivatedRouteData(TRACK);
}
