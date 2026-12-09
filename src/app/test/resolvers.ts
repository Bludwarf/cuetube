import {ActivatedRouteSnapshot, ResolveFn} from '@angular/router';
import {inject, Signal} from '@angular/core';
import {DiscService} from '../disc/disc.service';
import {discToCueDisc} from '../disc/cue-disc.mapper';
import {getRouteOrQueryParam, injectActivatedRouteData} from '../../utils/angular-utils';
import {CueDisc} from '../../cue-disc';
import Track = CueDisc.Track;

async function getABTrack(ab: 'a' | 'b', discService: DiscService, route: ActivatedRouteSnapshot) {
    const discId = getRouteOrQueryParam(`${ab}d`, route);
    const disc = discToCueDisc(discService.getDisc(discId));
    const trackNumber = Number(getRouteOrQueryParam(`${ab}t`, route));
    return disc.getTrackByNumber(trackNumber);
}

type ABTracks = [Track, Track];
export const abTracksResolver: ResolveFn<ABTracks> = async (
    route: ActivatedRouteSnapshot,
) => {
    const discService = inject(DiscService);

    return [
        await getABTrack('a', discService, route),
        await getABTrack('b', discService, route),
    ];
};

export const AB_TRACKS = 'abTracks';

// Alternative sans injection de provider à injectCollection()
export function injectABTracks(): Signal<ABTracks> {
    return injectActivatedRouteData(AB_TRACKS);
}
