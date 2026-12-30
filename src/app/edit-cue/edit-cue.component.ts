import {Component, inject, NgZone, OnInit} from '@angular/core';
import {CueDisc} from '../../cue-disc';
import {CueFormat, CuePrinter} from '../../CuePrinter';
import {environment} from '../../environments/environment-with-dot-env';
import {downloadFile} from '../../utils/file-utils';
import {DiscService} from '../disc/disc.service';
import {discToCueDisc} from '../disc/cue-disc.mapper';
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
    downloadConflict?: 'filename' | 'text';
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
        const saved = this.discService.getDisc(discId, false, false);
        return saved ? discToCueDisc(saved, 'editor') : this.getDiscToCreate(discId);
    }

    private getDiscToCreate(discId: string) {
        const draft = this.getVideoDraft(discId);
        this.discToCreateFromOtherPage = !!draft;
        const disc = draft ?? new CueDisc();
        disc.id = discId;
        if (!draft) {
            disc.src = `https://www.youtube.com/watch?v=${encodeURIComponent(discId)}`;
            disc.newFile().newTrack();
        } else if (!disc.tracks.length) {
            disc.files[0].newTrack();
        }
        return disc;
    }

    private getVideoDraft(discId: string): CueDisc | undefined {
        const raw = localStorage.getItem('discToCreate');
        if (raw) {
            try {
                // LocalStoragePersistence sérialise à nouveau la chaîne renvoyée par CueDisc.toJSON().
                const value = JSON.parse(raw);
                const draft = CueDisc.fromJSON(typeof value === 'string' ? JSON.parse(value) : value);
                // La feuille ne contient pas l'id du disque. Le lecteur transmet une seule vidéo.
                if (draft.files.length === 1 && draft.files[0].videoId === discId) {
                    return draft;
                }
            } catch {
                // Un brouillon illisible ne doit pas empêcher de créer un autre disque.
            }
        }
    }

    refreshDownloadConflict() {
        if (this.downloadConflict) {
            this.downloadConflict = CuePrinter.compatibilityIssue(this.disc.cuesheet);
        }
    }

    downloadCue(format?: CueFormat) {
        this.downloadConflict = undefined;
        if (!this.disc.files.length) {
            alert('Ajoutez au moins un fichier avant de télécharger le disque.');
            return;
        }
        for (const file of this.disc.files) {
            if (!file.tracks.length) {
                alert(`Le fichier ${file.index + 1} ne contient aucune piste.`);
                return;
            }
            if (!file.hasValidSource) {
                const tracks = file.tracks.map(track => track.nonNullTrackTitle).join(', ');
                alert(`Source absente ou invalide pour le fichier ${file.index + 1} (${tracks}). Saisissez un identifiant vidéo YouTube valide.`);
                return;
            }
        }
        // CuePrinter met à jour le commentaire de génération du fichier.
        const cue = structuredClone(this.disc.cuesheet);
        const conflict = CuePrinter.compatibilityIssue(cue);
        if (conflict && (!format || (format === 'libcue' && conflict === 'filename'))) {
            this.downloadConflict = conflict;
            return;
        }
        // Les temps ont pu changer depuis l'ouverture de l'éditeur. Scinder uniquement la copie.
        cue.files = cue.files.flatMap(file => {
            const files: cuesheet.File[] = [];
            let previous = -1;
            for (const track of file.tracks) {
                // Les pistes créées par l'éditeur héritent du type de fichier MP3.
                if (track.type === CueDisc.File.DEFAULT_TYPE) {
                    track.type = 'AUDIO';
                }
                const time = track.indexes?.[0]?.time;
                const frame = time && (time.min * 60 + time.sec) * 75 + (time.frame ?? 0);
                if (!files.length || frame <= previous) {
                    files.push({...file, tracks: []});
                }
                files.at(-1).tracks.push(track);
                previous = frame;
            }
            return files;
        });
        let content: string;
        try {
            content = CuePrinter.print(cue, {version: environment.appVersion}, format);
        } catch (error) {
            alert(`Téléchargement impossible. ${error.message}`);
            return;
        }
        downloadFile(`${this.disc.id}.cue`, content);
    }

    newFile() {
        // Un ajout manuel doit avoir sa propre source, même après suppression de tous les fichiers.
        this.disc.newFile('').newTrack();
    }

    removeFile(file: CueDisc.File) {
        this.disc.removeFile(file);
        this.refreshDownloadConflict();
    }

}
