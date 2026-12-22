import {Component, inject} from '@angular/core';
import {ButtonComponent} from '../../button/button.component';
import {NotifyService} from '../../notify.service';

@Component({
    selector: 'app-local-storage',
    imports: [
        ButtonComponent
    ],
    templateUrl: './local-storage.component.html',
    styleUrl: './local-storage.component.css',
})
export class LocalStorageComponent {

    private readonly notifyService = inject(NotifyService);

    protected cleanUp() {
        for (const key in localStorage) {
            if (
                key.startsWith('disc.')
                || key.startsWith('collection.')
                || key === 'collections2026'
                || key === 'collectionsNames'
                || key === 'connectedToGoogleDrive'
                || key === 'discIds'
                || key === 'discs2026'
                || key === 'internetArchiveDiscMappings'
                || key === 'musicBrainz.oAuth2Token'
                || key === 'syncState'
                || key === 'youTubeDiscMappings'
            ) {
                localStorage.removeItem(key);
                console.debug(`${key} supprimé`);
            }
        }
        this.notifyService.success(`Ménage terminé`);
    }
}
