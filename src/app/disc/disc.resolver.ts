import {ActivatedRouteSnapshot, ResolveFn} from '@angular/router';
import {Disc as Disc2026} from '../../refacto-2026/disc';
import {computed, inject, Signal} from '@angular/core';
import {DiscService} from '../../refacto-2026/disc.service';
import {getRouteOrQueryParam, injectActivatedRouteData} from '../../utils/angular-utils';
import {MappedDisc} from '../../refacto-2026/mapped-disc';
import {CompoundMappedDiscService} from '../../refacto-2026/compound-mapped-disc.service';

export const DISC = 'disc';
export const discResolver: ResolveFn<Disc2026> = async (
    route: ActivatedRouteSnapshot,
): Promise<Disc2026> => {
    const discService = inject(DiscService);
    const discId = getRouteOrQueryParam('id', route);
    return discService.getDisc(discId, true);
};

// Alternative sans injection de provider à injectCollection()
export function injectDisc(): Signal<Disc2026> {
    return injectActivatedRouteData(DISC);
} // Alternative sans injection de provider à injectCollection()
export const MAPPED_DISC = 'mappedDisc';
export const mappedDiscResolver: ResolveFn<MappedDisc> = (
    route: ActivatedRouteSnapshot,
): MappedDisc => {
    const discService = inject(DiscService);
    const mappedDiscService = inject(CompoundMappedDiscService);

    const discId = getRouteOrQueryParam('id', route);
    const disc = discService.getDisc(discId);
    return mappedDiscService.getMappedDisc(discId, disc);
};

// Alternative sans injection de provider à injectCollection()
export function injectMappedDisc(): Signal<MappedDisc> {
    return injectActivatedRouteData(MAPPED_DISC);
}

export function computeMappedDisc(disc: Signal<Disc2026>, discId: Signal<string>, compoundMappedDiscService: CompoundMappedDiscService)
    : Signal<MappedDisc> {
    return computed(() => compoundMappedDiscService.getMappedDisc(discId(), disc()));
}
