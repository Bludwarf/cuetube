import {afterNextRender, computed, ElementRef, inject, Injector, Signal} from '@angular/core';
import {
    ActivatedRoute,
    ActivatedRouteSnapshot,
    Event,
    NavigationEnd,
    NavigationExtras,
    NavigationStart,
    Router as AngularRouter
} from '@angular/router';
import {takeUntilDestroyed, toSignal} from '@angular/core/rxjs-interop';
import {AbstractControl, FormArray, ValidationErrors, ValidatorFn} from '@angular/forms';
import {filter} from 'rxjs/internal/operators';

export function getRouteOrQueryParam(name: string, route: ActivatedRouteSnapshot): string | undefined {
    return route.paramMap.get(name) ?? route.queryParamMap.get(name);
}

// TODO faire comme input d'Angular, qui ne nécessite pas de passer "key"
export function injectQueryParam<T = string>(key: string, mapper?: (value: string) => T): Signal<T> {
    const route = inject(ActivatedRoute);
    const queryParamMap = toSignal(route.queryParamMap, {requireSync: true});
    return computed(() => {
        const value = queryParamMap().get(key);
        return mapper ? mapper(value) : value as T;  // TODO pour éviter le "as T", il faut avoir une 2e version de la méthode : injectQueryParam(key: string, mapper: (value: string) => string): Signal<string>
    });
}

// TODO faire comme input d'Angular, qui ne nécessite pas de passer "key"
export function injectActivatedRouteParam(key: string): Signal<string> {
    const route = inject(ActivatedRoute);
    const paramMap = toSignal(route.paramMap, {requireSync: true});
    return computed(() => paramMap().get(key));
}

export function injectActivatedRouteData<T>(key: string): Signal<T> {
    const route = inject(ActivatedRoute);
    const data = toSignal(route.data, {requireSync: true});
    return computed(() => data()[key]);
}

export function injectActivatedRouteSnapshotData<T>(key: string, route: ActivatedRouteSnapshot): T {
    return route.data[key];
}

export function uniqueValidator(): ValidatorFn {
    return (array: AbstractControl): ValidationErrors | null => {
        const values = (array as FormArray).controls.map(c => c.value);
        const hasDuplicates = new Set(values).size !== values.length;
        return hasDuplicates ? {duplicates: true} : null;
    };
}

/**
 * Équivalent du "withInMemoryScrolling" d'Angular mais pour un élément spécifique (et pas seulement le document principal)
 */
export function withInMemoryScrolling<T extends HTMLElement>(getScrollContainer: () => ElementRef<T>) {
    const injector = inject(Injector);
    const router = injector.get(AngularRouter);
    const scrollPositions = new Map<string, number>();
    const on = <E extends Event>
    (predicate: (value: Event, index: number) => value is E, cb: (nativeElement: T) => any) => {
        router.events.pipe(
            filter(predicate),
            takeUntilDestroyed(),
        ).subscribe(() => {
            // À ce stade, router.url est encore l'URL qu'on quitte
            const nativeElement = getScrollContainer()?.nativeElement;
            if (nativeElement) {
                cb(nativeElement);
            }
        });
    };

    // Sauvegarde la position AVANT que la navigation ne change le contenu
    on(event => event instanceof NavigationStart, scrollContainer => {
        scrollPositions.set(
            router.url,
            scrollContainer.scrollTop,
        );
    });

    // Restaure la position APRÈS que le nouveau contenu soit rendu
    on(event => event instanceof NavigationEnd, scrollContainer => {
        afterNextRender(() => {
            scrollContainer.scrollTop = scrollPositions.get(router.url) ?? 0;
        }, {injector});
    });
}

/**
 * Router Angular avec le même comportement par défaut que routerLink pour les liens relatifs (qui ne commencent pas par `/`)
 */
export class Router {
    private readonly angularRouter = inject(AngularRouter);
    private readonly activatedRoute = inject(ActivatedRoute);

    /**
     * @example `navigate(['../..'])`
     */
    async navigate(commands: readonly any[], extras?: NavigationExtras): Promise<boolean> {
        const firstCar = commands?.[0]?.toString()?.[0];
        if (firstCar !== '/') {
            return this.angularRouter.navigate(commands, {
                ...extras,
                relativeTo: this.activatedRoute,
            });
        } else {
            return this.angularRouter.navigate(commands, extras);
        }
    }
}
