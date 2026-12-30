import {Component, EventEmitter, Input, OnInit, Output} from '@angular/core';
import {CueDisc} from '../../cue-disc';
import {yth} from '../../yt-helper';
import {LocalStoragePrefsService} from '../local-storage-prefs.service';
import {EditCueComponent} from '../edit-cue/edit-cue.component';
import $ from 'jquery';
import Track = CueDisc.Track;

@Component({
    selector: 'app-edit-cue-file',
    templateUrl: './edit-cue-file.component.html',
    styleUrls: ['./edit-cue-file.component.css'],
    standalone: false
})
export class EditCueFileComponent implements OnInit {

    @Input() file: CueDisc.File;
    @Input() parent: EditCueComponent;
    @Output() fileRemove = new EventEmitter<CueDisc.File>();

    constructor(public prefs: LocalStoragePrefsService) {
    }

    ngOnInit() {
    }

    getTracklist(tracks) {
        return yth.getTracklist(tracks);
    }

    prompt(text, placeholder) {
        return prompt(text, placeholder);
    }

    setTracklist(tracklist, file) {
        yth.setTracklist(tracklist, file);
    }

    setTracklistFromButton($event, file) {
        const button: HTMLButtonElement = $event.currentTarget;
        const $textarea = $('textarea', button.parentElement);
        this.setTracklist($textarea.val(), file);
    }

    removeTrack(track: Track) {
        track.remove();
        this.parent.removedTracks.push(track);
        this.parent.refreshDownloadConflict();
    }

    removeFile(file: CueDisc.File) {
        this.fileRemove.emit(file);
    }

    get fileAnchorId(): string {
        return `file-${this.file.index}`;
    }

    get tracksAnchorId(): string {
        return this.fileAnchorId + '-tracks';
    }

    get tracklistAnchorId(): string {
        return this.fileAnchorId + '-tracklist';
    }

}
