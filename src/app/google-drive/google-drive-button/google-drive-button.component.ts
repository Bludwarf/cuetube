import {Component, inject, input, NgZone} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {PersistenceService} from '../../persistence/persistence.service';

@Component({
    selector: 'app-google-drive-button',
    imports: [],
    templateUrl: './google-drive-button.component.html',
    styleUrl: './google-drive-button.component.css',
})
export class GoogleDriveButtonComponent {
    protected connecting = false;
    private readonly persistenceService = inject(PersistenceService);
    readonly v2 = input<boolean>(true);

    constructor(
        public http: HttpClient,
        public ngZone: NgZone,
    ) {
    }

    protected get connected(): boolean {
        return this.persistenceService.connectedToGoogleDrive;
    }

    // gapiClient.isSignedIn(GOOGLE_AUTH_PARAMS.clientId).then(isSignedIn => this.connectedToGoogleDrive = isSignedIn);
    async connectToGoogleDrive() {
        if (await this.checkStorageAccess()) {
            await this.connectToGoogleDriveV2();
        }
    }

    private async checkStorageAccess() {
        if ('requestStorageAccess' in document) {
            try {
                await document.requestStorageAccess();
                return true;
            } catch (err) {
                alert('requestStorageAccess refusé');
                return false;
            }
        }
    }

    private async connectToGoogleDriveV2() {
        await this.persistenceService.connectToGoogleDrive(this.v2(), connecting => {
            this.ngZone.run(() => this.connecting = connecting);
        });
    }

    disconnectFromGoogleDrive() {
        this.ngZone.run(() => this.persistenceService.disconnectFromGoogleDrive());
    }

}
