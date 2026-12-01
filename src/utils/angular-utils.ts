import {computed, inject, Signal} from '@angular/core';
import {ActivatedRoute, ActivatedRouteSnapshot} from '@angular/router';
import {toSignal} from '@angular/core/rxjs-interop';
import {AbstractControl, FormArray, ValidationErrors, ValidatorFn} from '@angular/forms';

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

export function uniqueValidator(): ValidatorFn {
    return (array: AbstractControl): ValidationErrors | null => {
        const values = (array as FormArray).controls.map(c => c.value);
        const hasDuplicates = new Set(values).size !== values.length;
        return hasDuplicates ? {duplicates: true} : null;
    };
}
