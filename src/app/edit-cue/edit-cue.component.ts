import {Component, inject, NgZone, OnInit} from '@angular/core';
import {CueDisc} from '../../cue-disc';
import {DiscService} from '../disc/disc.service';
import {cueDiscToDisc, discToCueDisc} from '../disc/cue-disc.mapper';
import * as _ from 'underscore';
import {LocalStoragePrefsService} from '../local-storage-prefs.service';
import {getParameterByName} from '../../utils/utils';
import {hideLoader} from '../app.component';
import Track = CueDisc.Track;

@Component({
    selector: 'app-edit-cue',
    templateUrl: './edit-cue.component.html',
    styleUrls: ['./edit-cue.component.css'],
    standalone: false
})
export class EditCueComponent implements OnInit {

    private readonly discService = inject(DiscService);
    disc: CueDisc;
    /** true si a commencé la création du disque depuis une autre page */
    public discToCreateFromOtherPage = false;

    /** Pistes à supprimer après la sauvegarde du disque */
    removedTracks: Track[] = [];

    constructor(
        private zone: NgZone,
        public prefs: LocalStoragePrefsService,
    ) {
    }

    async ngOnInit() {
        const params = {
            id: getParameterByName('id', undefined)
        };
        if (!params.id) {
            alert('Veuillez indiquer l\'id du disque à modifier');
            return;
        }

        this.disc = await this.getDisc(params.id);
        hideLoader();
        this.zone.run(() => {
        });

        // Détection de changement du disque
        this.prefs.discSaved.subscribe(() => window.document.location.reload());
        this.prefs.discPrefsSaved.subscribe(() => window.document.location.reload());
    }

    private async getDisc(discId: string) {
        try {
            return discToCueDisc(this.discService.getDisc(discId));
        } catch {
            return this.getDiscToCreate(discId);
        }
    }

    private getDiscToCreate(discId: string) {
        // On est peut-être en train de créer ce disque ?
        const cue = new cuesheet.CueSheet();
        const discToCreateJson = localStorage.getItem('discToCreate');
        this.discToCreateFromOtherPage = !!discToCreateJson;

        if (!this.discToCreateFromOtherPage) {
            const discToCreate = new CueDisc(cue);

            if (!discToCreate.id) {
                discToCreate.id = discId;
            }
            if (!discToCreate.src) {
                discToCreate.src = `https://www.youtube.com/watch?v=${discId}`;
            }
            if (!discToCreate.files?.length) {
                this.newFile(discToCreate);
            }

            return discToCreate;

        } else {
            const discToCreate = JSON.parse(discToCreateJson) as CueDisc;
            _.extend(cue, discToCreate);
            return new CueDisc(cue);
        }
    }

    newFile(disc = this.disc) {
        const file = disc.newFile();
        file.newTrack();
    }

    removeFile(file: CueDisc.File) {
        this.disc.removeFile(file);
    }

}
