import {inject, Injectable} from '@angular/core';
import {ToastrService} from 'ngx-toastr';
import {notify, NotifyOptions} from '../utils/utils';

@Injectable({providedIn: 'root'})
export class NotifyService {
    private readonly toastrService = inject(ToastrService);

    success(message: string) {
        this.notify(message, {
            level: 'success',
        });
    }

    notify(message: string, options?: NotifyOptions) {
        notify(message, {
            toastrService: this.toastrService,
            ...options,
        });
    }
}
